"""hwpx → 정규 MD 재추출기.

실행: python python/extract.py [원본폴더] [--다시]
- 원본폴더 기본값: 이 도구 폴더의 상위(11. 시험지침서_hwpx).
- 결과: 원본폴더/_정규md/<하위폴더>/<문서이름>/<문서이름>.md 와 images/
- 원본 hwpx 는 읽기만 한다. 결과 md 가 이미 있으면 건너뛴다(사람이 고친 md 보호).
  --다시 를 주면 기존 결과 폴더를 _정규md/보관/<시각>/ 로 옮긴 뒤 다시 뽑는다.
- 손으로 친 번호(1. / 1.1 / 1.1.1 / (1) / 1) / ① 등)를 보고 제목 단계를 정하고 번호 글자는 지운다.
  번호는 생성기가 다시 매긴다. 원래 번호와 다시 매긴 번호가 다르면 '확인 필요' 주석을 남긴다.
"""
import datetime as dt
import re
import shutil
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hwpxkit as K  # noqa: E402

NS = {"hp": "http://www.hancom.co.kr/hwpml/2011/paragraph", "hh": "http://www.hancom.co.kr/hwpml/2011/head",
      "hc": "http://www.hancom.co.kr/hwpml/2011/core", "opf": "http://www.idpf.org/2007/opf/"}
HP = "{%s}" % NS["hp"]
HH = "{%s}" % NS["hh"]
HC = "{%s}" % NS["hc"]
SKIP_DIRS = {"_md", "_정규md", "_출력hwpx", "시험지침서변환_v1.0", "Codex"}
HWPUNIT_PER_MM = 7200 / 25.4
CIRCLED = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳"
GA = "가나다라마바사아자차카타파하"
BULLET_CHARS = "•●○◦▪■□◆◇▶▷►-–·"

# 상대 단계 번호(앞 dotted 제목 아래에서 차례로 깊어짐)
REL_PATTERNS = [
    ("paren", re.compile(r"^\((\d{1,2})\)\s*(\S.*)$")),
    ("rparen", re.compile(r"^(\d{1,2})\)\s*(\S.*)$")),
    ("circle", re.compile(r"^([①-⑳])\s*(\S.*)$")),
    ("bracket", re.compile(r"^\[(\d{1,2})\]\s*(\S.*)$")),
    ("ga", re.compile(r"^([가-하])\.\s+(\S.*)$")),
    ("gaparen", re.compile(r"^\(([가-하])\)\s*(\S.*)$")),
    ("garparen", re.compile(r"^([가-하])\)\s+(\S.*)$")),
]
D4 = re.compile(r"^(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.?\s*(\S.*)$")
D3 = re.compile(r"^(\d{1,2})\.(\d{1,2})\.(\d{1,2})\.?(?![\d])\s*(\S.*)$")
D2 = re.compile(r"^(\d{1,2})\.(\d{1,2})\.?(?![\d.])\s*(\S.*)$")
D1 = re.compile(r"^(\d{1,2})\.(?![\d])\s*(\S.*)$")
TBL_CAP = re.compile(r"^(?:Table|표|<표)\s*(\d+)\s*[.):>]?\s*(.*)$", re.I)
CAP_HEAD = re.compile(r"^\s*(?:Fig\.?|Figure|그림|<그림|Table|표|<표)\s*\d*\s*[.):>]?\s*", re.I)
FIG_CAP = re.compile(r"^(?:Fig\.?|Figure|그림|<그림)\s*(\d+)\s*[.):>]?\s*(.*)$", re.I)


def rel_value(kind, s):
    if kind == "circle":
        return CIRCLED.index(s) + 1
    if kind in ("ga", "gaparen", "garparen"):
        return GA.index(s) + 1
    return int(s)


def t_text(t):
    out = [t.text or ""]
    for c in t:
        tag = c.tag.split("}")[-1]
        if tag in ("fwSpace", "nbSpace", "tab"):
            out.append(" ")
        elif tag == "lineBreak":
            out.append("\n")
        out.append(c.tail or "")
    return "".join(out)


def esc_md(s):
    s = s.replace("\\", "\\\\").replace("*", "\\*").replace("|", "\\|").replace("$$", "\\$$")
    s = re.sub(r"<(?=[A-Za-z/!])", "&lt;", s)
    s = re.sub(r"&(?=(lt|gt|amp|quot);)", "&amp;", s)
    return s


def segs_to_md(segs):
    """segs: [(kind, text, bold, v)] kind t|br|eq|img(text=md)."""
    out = []
    for kind, text, bold, v in segs:
        if kind == "br":
            out.append("<br>")
            continue
        if kind in ("eq", "img"):
            out.append(text)
            continue
        s = esc_md(text).replace("\n", "<br>")
        if v in ("sub", "sup") and s.strip():
            s = f"<{v}>{s}</{v}>"
        if bold and s.strip():
            lead = len(s) - len(s.lstrip(" "))
            trail = len(s) - len(s.rstrip(" "))
            s = " " * lead + "**" + s.strip(" ") + "**" + " " * trail
        out.append(s)
    md = "".join(out)
    md = md.replace("****", "")
    return re.sub(r"[  ]+", " ", md).strip()


def plain(segs):
    return "".join(t for k, t, _, _ in segs if k == "t").replace("\n", " ")


def strip_prefix(segs, n):
    """앞의 글자 n개(공백 포함, 평문 기준)를 지운다."""
    out = []
    for k, t, b, v in segs:
        if n > 0 and k == "t":
            if len(t) <= n:
                n -= len(t)
                continue
            t = t[n:]
            n = 0
        out.append((k, t, b, v))
    return out


def lstrip_segs(segs):
    out = list(segs)
    while out and out[0][0] == "t" and out[0][1].strip() == "":
        out.pop(0)
    if out and out[0][0] == "t":
        k, t, b, v = out[0]
        out[0] = (k, t.lstrip(), b, v)
    return out


ORIG_PB = "<!-- 원본 쪽나눔(생성 때 무시) -->"


class Doc:
    def __init__(self, path, out_dir):
        self.path = path
        self.out_dir = out_dir
        self.img_dir = out_dir / "images"
        self.entries, _ = K.read_zip(path)
        self.header = ET.fromstring(self.entries["Contents/header.xml"])
        self.cp = {}
        for c in self.header.iter(HH + "charPr"):
            v = "sub" if c.find(HH + "subscript") is not None else "sup" if c.find(HH + "supscript") is not None else "n"
            self.cp[c.get("id")] = (c.find(HH + "bold") is not None, v)
        hpf = ET.fromstring(self.entries["Contents/content.hpf"])
        self.href = {i.get("id"): i.get("href") for i in hpf.iter("{%s}item" % NS["opf"])}
        self.secs = sorted([n for n in self.entries if re.match(r"Contents/section\d+\.xml$", n)], key=lambda s: int(re.findall(r"\d+", s)[0]))
        self.lines = []
        self.notes = 0
        self.img_files = {}
        self.img_n = 0
        self.stats = {"장": 0, "제목": 0, "표": 0, "그림": 0, "확인필요": 0, "번호불일치": 0, "수식": 0, "쪽나눔": 0, "bmp변환": 0}
        # 번호 상태
        self.counters = [0] * 7
        self.dot_level = 0
        self.rel_stack = []
        self.ch = 0
        self.pending_tcap = None
        self.last_block = None

    # ---------- 공통
    def note(self, msg):
        self.lines.append(f"<!-- 확인 필요: {msg} -->")
        self.notes += 1
        self.stats["확인필요"] += 1

    def emit(self, s, kind):
        if self.pending_tcap is not None and kind != "tbl":
            cap = self.pending_tcap
            self.pending_tcap = None
            self.lines.append(esc_md(cap) if not cap.startswith(("#", "-", "[", "|", "!", "<")) else "\\" + esc_md(cap))
            self.lines.append("")
        self.lines.append(s)
        self.lines.append("")
        self.last_block = kind

    def image_md(self, pic, cap=""):
        img = pic.find(".//" + HC + "img")
        bid = img.get("binaryItemIDRef") if img is not None else None
        href = self.href.get(bid)
        if not href or href not in self.entries:
            self.stats["확인필요"] += 1
            return f"![{cap}](사진:원본그림없음_{bid})"
        if href not in self.img_files:
            data = self.entries[href]
            self.img_n += 1
            ext = href.rsplit(".", 1)[-1].lower()
            name = f"그림{self.img_n:02d}"
            self.img_dir.mkdir(parents=True, exist_ok=True)
            if ext == "bmp":
                png = K.bmp_to_png(data)
                (self.img_dir / "원본").mkdir(exist_ok=True)
                (self.img_dir / "원본" / f"{name}.bmp").write_bytes(data)
                if png:
                    (self.img_dir / f"{name}.png").write_bytes(png)
                    self.img_files[href] = f"images/{name}.png"
                    self.stats["bmp변환"] += 1
                else:
                    (self.img_dir / f"{name}.bmp").write_bytes(data)
                    self.img_files[href] = f"images/{name}.bmp"
            else:
                (self.img_dir / f"{name}.{ext}").write_bytes(data)
                self.img_files[href] = f"images/{name}.{ext}"
        sz = pic.find(HP + "sz")
        cur = pic.find(HP + "curSz")
        w = int(sz.get("width")) if sz is not None else 0
        if not w and cur is not None:
            w = int(cur.get("width"))
        attr = f"{{너비={w / HWPUNIT_PER_MM:.1f}mm}}" if w > 0 else ""
        self.stats["그림"] += 1
        return f"![{cap}]({self.img_files[href]}){attr}"

    def obj_caption(self, el):
        """그림·표 개체에 붙은 캡션(hp:caption)의 글자. 'Fig. n.' 'Table n.' 머리는 지운다(생성기가 다시 매김)."""
        cap = el.find(HP + "caption")
        if cap is None:
            return ""
        s = " ".join(" ".join(t_text(t) for t in q.iter(HP + "t")) for q in cap.iter(HP + "p"))
        s = re.sub(r"\s+", " ", s).strip()
        return CAP_HEAD.sub("", s).strip()

    def img_cap(self, el):
        return esc_md(self.obj_caption(el)).replace("[", "\\[").replace("]", "\\]")

    # ---------- 문단 → 조각
    def para_segs(self, p, in_cell=False):
        """문단을 [(kind,text,bold,v)] 와 따로 나올 개체 목록으로. 개체는 ('tbl',el) ('pic',el) ('box',[paras])."""
        segs, objs = [], []
        for r in p.findall(HP + "run"):
            bold, v = self.cp.get(r.get("charPrIDRef"), (False, "n"))
            for ch in r:
                tag = ch.tag.split("}")[-1]
                if tag == "t":
                    tx = t_text(ch)
                    parts = tx.split("\n")
                    for k, part in enumerate(parts):
                        if k:
                            segs.append(("br", "", False, "n"))
                        if part:
                            segs.append(("t", part, bold, v))
                elif tag == "equation":
                    sc = ch.find(HP + "script")
                    segs.append(("eq", "$$" + (sc.text or "").replace("$$", "") + "$$", False, "n"))
                    self.stats["수식"] += 1
                elif tag == "pic":
                    if in_cell:
                        segs.append(("img", self.image_md(ch, self.img_cap(ch)), False, "n"))
                    else:
                        objs.append(("pic", ch, len(segs)))
                elif tag == "tbl":
                    objs.append(("tbl", ch, len(segs)))
                elif tag in ("rect", "ellipse", "polygon", "container"):
                    dt_ = ch.find(".//" + HP + "drawText")
                    if dt_ is not None:
                        objs.append(("box", dt_.findall(".//" + HP + "p"), len(segs)))
        return segs, objs

    # ---------- 표
    def cell_md(self, tc):
        paras = []
        for p in tc.find(HP + "subList").findall(HP + "p"):
            segs, objs = self.para_segs(p, in_cell=True)
            for kind, el, _ in objs:
                if kind == "tbl":  # 표 안의 표는 글자로 펼침
                    rows = []
                    for tr in el.findall(HP + "tr"):
                        rows.append(" / ".join(self.flat_text(tc2) for tc2 in tr.findall(HP + "tc")))
                    segs.append(("t", " [표: " + " // ".join(rows) + "]", False, "n"))
                    self.stats["확인필요"] += 1
                elif kind == "box":
                    segs.append(("t", " " + " ".join(self.flat_text(x) for x in el), False, "n"))
            m = segs_to_md(segs)
            paras.append(m)
        while len(paras) > 1 and paras[-1] == "":
            paras.pop()
        while len(paras) > 1 and paras[0] == "":
            paras.pop(0)
        return paras

    def flat_text(self, el):
        return "".join(t_text(t) for t in el.iter(HP + "t")).strip()

    def table_md(self, tbl):
        cells = []
        for tr in tbl.findall(HP + "tr"):
            for tc in tr.findall(HP + "tc"):
                a = tc.find(HP + "cellAddr")
                s = tc.find(HP + "cellSpan")
                cells.append((int(a.get("rowAddr")), int(a.get("colAddr")), int(s.get("rowSpan")), int(s.get("colSpan")), self.cell_md(tc), tc))
        cells.sort(key=lambda x: (x[0], x[1]))
        nrow = int(tbl.get("rowCnt"))
        has_pic = any(tc.find(".//" + HP + "pic") is not None for *_, tc in cells)
        spans = any(rs > 1 or cs > 1 for _, _, rs, cs, _, _ in cells)
        multi = any(len(p) > 1 for *_, p, _ in cells)
        nested = tbl.find(".//" + HP + "tc//" + HP + "tbl") is not None
        self.stats["표"] += 1
        layout = has_pic and int(tbl.get("rowCnt")) * int(tbl.get("colCnt")) <= 6
        if not (spans or multi or has_pic or nested):
            ncol = int(tbl.get("colCnt"))
            grid = [[""] * ncol for _ in range(nrow)]
            for r, c, _, _, p, _ in cells:
                grid[r][c] = p[0] if p else ""
            out = ["| " + " | ".join(grid[0]) + " |", "| " + " | ".join(["---"] * ncol) + " |"]
            out += ["| " + " | ".join(row) + " |" for row in grid[1:]]
            return "\n".join(out)
        out = ['<table class="배치">' if layout else "<table>"]
        for r in range(nrow):
            row = [x for x in cells if x[0] == r]
            tds = []
            for _, _, rs, cs, p, _ in row:
                tag = "th" if (r == 0 and not layout) else "td"
                at = (f' rowspan="{rs}"' if rs > 1 else "") + (f' colspan="{cs}"' if cs > 1 else "")
                tds.append(f"<{tag}{at}>" + "<br>".join(p) + f"</{tag}>")
            out.append("<tr>" + "".join(tds) + "</tr>")
        out.append("</table>")
        return "\n".join(out)

    # ---------- 제목 판별
    def classify(self, text):
        """(단계, 지울 글자수, 원래번호튜플, 종류) 또는 None."""
        lead = len(text) - len(text.lstrip())
        s = text.strip()
        for lv, rx in ((4, D4), (3, D3), (2, D2)):
            m = rx.match(s)
            if m:
                nums = tuple(int(x) for x in m.groups()[:lv])
                if nums[0] != self.ch:
                    return None  # 본문 속 숫자(예: 1.5 mL)로 보고 본문 처리
                body = m.groups()[lv]
                return lv, lead + len(s) - len(body), nums, "dot"
        m = D1.match(s)
        if m:
            n = int(m.group(1))
            if self.ch < n <= self.ch + 2 and len(s) <= 40:
                return 1, lead + len(s) - len(m.group(2)), (n,), "dot"
            return None
        if self.ch == 0:
            return None
        for kind, rx in REL_PATTERNS:
            m = rx.match(s)
            if m:
                return -1, lead + len(s) - len(m.group(2)), (rel_value(kind, m.group(1)),), kind
        return None

    def heading(self, segs, text, cls):
        lv, cut, nums, kind = cls
        if kind == "dot":
            self.dot_level = lv
            self.rel_stack = []
            if lv == 1:
                self.ch = nums[0]
        else:
            if kind in self.rel_stack:
                self.rel_stack = self.rel_stack[: self.rel_stack.index(kind) + 1]
            else:
                self.rel_stack.append(kind)
            lv = self.dot_level + len(self.rel_stack)
            if lv > 6:
                self.rel_stack.pop()
                return False
        self.counters[lv] += 1
        for k in range(lv + 1, 7):
            self.counters[k] = 0
        gen = tuple(self.counters[1:lv + 1]) if kind == "dot" else (self.counters[lv],)
        orig_txt = text.strip()[: cut - (len(text) - len(text.lstrip()))].strip()
        if gen != nums:
            self.stats["번호불일치"] += 1
            self.note(f'원문 번호 "{orig_txt}" 와 다시 매긴 번호가 다릅니다({".".join(map(str, gen))})')
        body = lstrip_segs(strip_prefix(segs, cut))
        body = [(k, t, False, v) for k, t, b, v in body]
        self.stats["제목"] += 1
        if lv == 1:
            self.stats["장"] += 1
        self.emit("#" * lv + " " + segs_to_md(body), "h")
        return True

    # ---------- 본문
    def paragraph(self, p):
        if p.get("pageBreak") == "1" and self.lines:
            # 원본 쪽나눔은 생성 때 쓰지 않는다(빈 쪽 방지). 필요하면 사람이 <!-- 쪽나눔 --> 으로 바꾼다.
            self.lines.append(ORIG_PB)
            self.lines.append("")
            self.stats["쪽나눔"] += 1
        segs, objs = self.para_segs(p)
        # 개체 위치에서 문단을 나눔
        cuts = [o[2] for o in objs]
        pieces, prev = [], 0
        for c in cuts:
            pieces.append(segs[prev:c])
            prev = c
        pieces.append(segs[prev:])
        for k, piece in enumerate(pieces):
            self.text_block(piece)
            if k < len(objs):
                kind, el, _ = objs[k]
                if kind == "pic":
                    self.emit(self.image_md(el, self.img_cap(el)), "img")
                elif kind == "tbl":
                    own = self.obj_caption(el)
                    if own:
                        self.flush_tcap()
                        cap = own
                    else:
                        cap = self.pending_tcap
                    self.pending_tcap = None
                    md = self.table_md(el)
                    if cap is not None:
                        self.lines.append("[표] " + esc_md(cap))
                    self.emit(md, "tbl")
                elif kind == "box":
                    self.note("글상자 안의 글자를 본문으로 옮겼습니다")
                    for bp in el:
                        t = segs_to_md(self.para_segs(bp)[0])
                        if t:
                            self.emit(self.guard(t), "p")

    def guard(self, md):
        if re.match(r"^(#|- |\* |\[표\]|\||!\[|<table|<!--|---)", md):
            return "\\" + md
        return md

    def text_block(self, segs):
        text = plain(segs)
        if not text.strip() and not any(k == "eq" for k, *_ in segs):
            return
        s = text.strip()
        # 캡션
        m = TBL_CAP.match(s)
        if m and len(s) <= 120:
            self.flush_tcap()
            self.pending_tcap = m.group(2).strip() or s
            return
        m = FIG_CAP.match(s)
        if m and self.last_block == "img" and len(s) <= 120:
            last = self.lines[-2]
            if last.startswith("![]("):
                self.lines[-2] = "![" + esc_md(m.group(2).strip()).replace("]", "\\]") + last[2:]
                return
        cls = self.classify(text)
        if cls and self.heading(segs, text, cls):
            return
        if s[0] in BULLET_CHARS and len(s) > 1 and (s[0] not in "-–·" or s[1] == " "):
            body = lstrip_segs(strip_prefix(segs, len(text) - len(text.lstrip()) + 1))
            self.emit("- " + segs_to_md(body), "li")
            return
        self.emit(self.guard(segs_to_md(lstrip_segs(segs))), "p")

    def flush_tcap(self):
        if self.pending_tcap is not None:
            cap = self.pending_tcap
            self.pending_tcap = None
            self.lines.append(self.guard(esc_md(cap)))
            self.lines.append("")

    # ---------- 표지·머리말 값
    def texts(self, el):
        return [re.sub(r"\s+", " ", t_text(t)).strip() for t in el.iter(HP + "t") if t_text(t).strip()]

    def meta(self):
        meta = {k: "" for k in K.META_KEYS}
        issues = []
        s0 = ET.fromstring(self.entries[self.secs[0]])
        cover = self.texts(s0)
        cv = {}
        for key, label in (("문서번호", "문서번호"), ("제정일자", "제정일자"), ("개정일자", "개정일자"), ("개정번호", "개정번호"),
                           ("작성팀", "작성팀"), ("작성자", "작성자")):
            cv[key] = self.label_value(cover, label)
        for t in cover:
            if t.endswith("시험지침서") and len(t) > 5:
                cv["항목명"] = t[: -len("시험지침서")].strip()
                break
        heads = []
        for sec in self.secs[1:] if len(self.secs) > 1 else self.secs:
            for h in ET.fromstring(self.entries[sec]).iter(HP + "header"):
                ts = self.texts(h)
                hv = {k: self.label_value(ts, k) for k in ("문서번호", "제정일자", "개정일자", "개정번호")}
                if "개정일자" in ts:
                    i = ts.index("개정일자")
                    hv["항목명"] = ts[i - 1] if i > 0 else ""
                heads.append(hv)
        if len(heads) > 1:
            issues.append(f"머리말이 {len(heads)}개 있습니다. 마지막 머리말 값을 비교에 썼습니다")
        hv = heads[-1] if heads else {}
        for k in K.META_KEYS:
            a = cv.get(k, "")
            b = hv.get(k, "")
            meta[k] = a or b
            if a and b and k.endswith("일자") and re.sub(r"\D", "", a) == re.sub(r"\D", "", b) and a.replace(" ", "") != b.replace(" ", ""):
                issues.append(f"{k}: 표지 '{a}' / 머리말 '{b}' 표기 모양이 다릅니다(숫자는 같음)")
            elif a and b and a.replace(" ", "") != b.replace(" ", ""):
                if k == "항목명" and a == "수질분야":
                    meta[k] = b
                    issues.append(f"표지 제목이 '{a} 시험지침서'입니다. 항목명은 머리말 값 '{b}'를 썼습니다")
                    continue
                meta[k + "_머리말"] = b
                issues.append(f"{k}: 표지 '{a}' / 머리말 '{b}' 가 다릅니다")
            if not meta[k]:
                issues.append(f"{k} 값을 찾지 못했습니다")
        if "○" in meta.get("문서번호", ""):
            issues.append(f"문서번호가 '{meta['문서번호']}' 입니다")
        return meta, issues

    def label_value(self, ts, label):
        for i, t in enumerate(ts):
            tt = t.replace(" ", "")
            if tt == label:
                return ts[i + 1] if i + 1 < len(ts) else ""
            if tt.startswith(label):
                return t.split(None, 1)[1].strip() if len(t.split(None, 1)) > 1 else tt[len(label):]
        return ""

    # ---------- 실행
    def run(self):
        overview = len(self.secs) == 1  # 0_검토승인 같은 표 문서
        meta, issues = self.meta()
        body_secs = self.secs if overview else self.secs[1:]
        for sec in body_secs:
            root = ET.fromstring(self.entries[sec])
            for p in root.findall(HP + "p"):
                if overview:
                    self.overview_para(p)
                else:
                    self.paragraph(p)
        self.flush_tcap()
        front = dict(meta)
        front["개정이력"] = []
        front["원본파일"] = K.nfc(self.path.name)
        front["추출일"] = dt.date.today().isoformat()
        if overview:
            front["생성대상"] = "아니오"
            issues.append("검토승인·개정이력·목차 문서는 표 문서라 v1.0 생성 대상에서 뺐습니다(2단계)")
        front["확인필요"] = issues
        self.stats["확인필요"] += len(issues)
        body = "\n".join(self.lines).rstrip() + "\n"
        body = re.sub(r"\n{3,}", "\n\n", body)
        return K.dump_front(front) + "\n" + body, meta, issues

    def overview_para(self, p):
        if p.get("pageBreak") == "1" and self.lines:
            self.lines += [ORIG_PB, ""]
        segs, objs = self.para_segs(p)
        t = segs_to_md(segs)
        if t:
            self.emit(self.guard(t), "p")
        for kind, el, _ in objs:
            if kind == "tbl":
                self.emit(self.table_md(el), "tbl")
            elif kind == "pic":
                self.emit(self.image_md(el), "img")
            elif kind == "box":
                for bp in el:
                    for kk, el2, _ in self.para_segs(bp)[1]:
                        if kk == "tbl":
                            self.emit(self.table_md(el2), "tbl")


def find_sources(root):
    out = []
    for p in sorted(root.rglob("*.hwpx")):
        rel = p.relative_to(root)
        if any(part in SKIP_DIRS for part in rel.parts):
            continue
        out.append(p)
    return out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    again = "--다시" in sys.argv
    root = Path(args[0]) if args else K.TOOL_DIR.parent
    out_root = root / "_정규md"
    stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    rows = []
    for src in find_sources(root):
        rel = src.relative_to(root)
        stem = K.nfc(src.stem)
        d = out_root / Path(K.nfc(str(rel.parent))) / stem
        md_path = d / f"{stem}.md"
        if md_path.exists():
            if not again:
                print("건너뜀(이미 있음):", md_path.relative_to(root))
                rows.append({"파일": K.nfc(str(rel)), "결과": "건너뜀"})
                continue
            bak = out_root / "보관" / stamp / Path(K.nfc(str(rel.parent))) / stem
            bak.parent.mkdir(parents=True, exist_ok=True)
            shutil.move(str(d), str(bak))
        try:
            d.mkdir(parents=True, exist_ok=True)
            doc = Doc(src, d)
            text, meta, issues = doc.run()
            md_path.write_text(text, encoding="utf-8")
            st = doc.stats
            rows.append({"파일": K.nfc(str(rel)), "결과": "완료", **{k: str(v) for k, v in st.items()}})
            print(f"완료 {rel}: 장 {st['장']} 제목 {st['제목']} 표 {st['표']} 그림 {st['그림']} 확인필요 {st['확인필요']}")
        except Exception as ex:  # 한 문서 실패가 전체를 멈추지 않게
            rows.append({"파일": K.nfc(str(rel)), "결과": f"실패: {ex!r}"})
            print("실패", rel, repr(ex))
    out_root.mkdir(exist_ok=True)
    import xlsxmini
    cols = ["파일", "결과", "장", "제목", "표", "그림", "수식", "쪽나눔", "bmp변환", "번호불일치", "확인필요"]
    xlsxmini.write(out_root / f"추출결과_{dt.date.today().isoformat()}.xlsx", cols, [[r.get(c, "") for c in cols] for r in rows])
    print("요약:", out_root / f"추출결과_{dt.date.today().isoformat()}.xlsx")


if __name__ == "__main__":
    main()
