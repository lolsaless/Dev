"""시험지침서변환 공통 엔진 (Python 판).

정규 MD → hwpx 생성에 쓰는 함수 모음. HTML 판 src/engine.js 와 같은 규칙으로 동작해야 하며,
tests/test_parity.py 가 두 엔진이 만든 section XML 이 같은지 대조한다.
표준 라이브러리만 사용한다.
"""
import io
import json
import math
import re
import struct
import unicodedata
import zipfile
import zlib
from pathlib import Path

TOOL_DIR = Path(__file__).resolve().parent.parent
TEMPLATE_PATH = TOOL_DIR / "template" / "template.hwpx"
IDS_PATH = TOOL_DIR / "template" / "ids.json"
CONFIG_PATH = TOOL_DIR / "config.json"

META_KEYS = ["문서번호", "항목명", "제정일자", "개정일자", "개정번호", "작성팀", "작성자"]


def nfc(s):
    return unicodedata.normalize("NFC", s)


def load_json(p):
    return json.loads(Path(p).read_text(encoding="utf-8"))


def esc(s):
    return (s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;"))


def iround(x):
    """JS 와 같은 반올림(0.5 는 올림)."""
    return int(math.floor(x + 0.5))


# ---------------------------------------------------------------- zip
def read_zip(path_or_bytes):
    data = path_or_bytes if isinstance(path_or_bytes, (bytes, bytearray)) else Path(path_or_bytes).read_bytes()
    z = zipfile.ZipFile(io.BytesIO(data))
    return {n: z.read(n) for n in z.namelist()}, z.namelist()


def write_hwpx(entries, order, out_path=None):
    """mimetype 을 첫 항목·무압축으로, 나머지는 deflate 로 묶는다."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        names = ["mimetype"] + [n for n in order if n != "mimetype"] + [n for n in entries if n not in order and n != "mimetype"]
        seen = set()
        for n in names:
            if n in seen or n not in entries:
                continue
            seen.add(n)
            ct = zipfile.ZIP_STORED if n == "mimetype" else zipfile.ZIP_DEFLATED
            zi = zipfile.ZipInfo(n, date_time=(2026, 1, 1, 0, 0, 0))
            zi.compress_type = ct
            z.writestr(zi, entries[n])
    data = buf.getvalue()
    if out_path:
        Path(out_path).write_bytes(data)
    return data


# ---------------------------------------------------------------- 그림
def image_size(b):
    """(가로px, 세로px, 형식) 또는 None. PNG/JPEG/BMP/GIF 머리만 읽는다."""
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", b[16:24])
        return w, h, "png"
    if b[:2] == b"\xff\xd8":
        i = 2
        while i + 9 < len(b):
            if b[i] != 0xFF:
                i += 1
                continue
            m = b[i + 1]
            if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7:
                i += 2
                continue
            ln = (b[i + 2] << 8) | b[i + 3]
            if m in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
                h = (b[i + 5] << 8) | b[i + 6]
                w = (b[i + 7] << 8) | b[i + 8]
                return w, h, "jpg"
            i += 2 + ln
        return None
    if b[:2] == b"BM" and len(b) > 26:
        w, h = struct.unpack("<ii", b[18:26])
        return abs(w), abs(h), "bmp"
    if b[:6] in (b"GIF87a", b"GIF89a"):
        w, h = struct.unpack("<HH", b[6:10])
        return w, h, "gif"
    return None


def png_encode(w, h, rows_rgb):
    """rows_rgb: 각 행 bytes(RGB). 표준 라이브러리 PNG 작성."""
    raw = b"".join(b"\x00" + r for r in rows_rgb)

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


def bmp_to_png(b):
    """무압축 BMP(1/4/8/24/32bit)를 PNG 로. 지원 못 하면 None."""
    try:
        off = struct.unpack("<I", b[10:14])[0]
        hsz = struct.unpack("<I", b[14:18])[0]
        w, h = struct.unpack("<ii", b[18:26])
        bpp = struct.unpack("<H", b[28:30])[0]
        comp = struct.unpack("<I", b[30:34])[0] if hsz >= 40 else 0
        if comp not in (0, 3) or (comp == 3 and bpp != 32):
            return None
        top_down = h < 0
        h = abs(h)
        ncol = struct.unpack("<I", b[46:50])[0] if hsz >= 40 else 0
        pal = []
        if bpp <= 8:
            ncol = ncol or (1 << bpp)
            pb = 14 + hsz
            for k in range(ncol):
                bb, gg, rr = b[pb + 4 * k], b[pb + 4 * k + 1], b[pb + 4 * k + 2]
                pal.append(bytes((rr, gg, bb)))
        stride = ((w * bpp + 31) // 32) * 4
        rows = []
        for y in range(h):
            src_y = y if top_down else h - 1 - y
            row = b[off + src_y * stride: off + src_y * stride + stride]
            out = bytearray()
            if bpp == 24:
                for x in range(w):
                    out += bytes((row[3 * x + 2], row[3 * x + 1], row[3 * x]))
            elif bpp == 32:
                for x in range(w):
                    out += bytes((row[4 * x + 2], row[4 * x + 1], row[4 * x]))
            elif bpp in (1, 4, 8):
                per = 8 // bpp
                mask = (1 << bpp) - 1
                for x in range(w):
                    byte = row[x // per]
                    shift = (per - 1 - x % per) * bpp
                    out += pal[(byte >> shift) & mask]
            else:
                return None
            rows.append(bytes(out))
        return png_encode(w, h, rows)
    except Exception:
        return None


# ---------------------------------------------------------------- 간단 YAML
def parse_front(text):
    """--- 로 감싼 앞부분을 읽어 (meta, 본문) 반환. 지원: '키: 값', '키:' 다음 '  - 값' 또는 '  - 키: 값' 묶음."""
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    if text.startswith("﻿"):
        text = text[1:]
    meta = {}
    if not text.startswith("---\n"):
        return meta, text
    end = text.find("\n---\n", 3)
    if end < 0:
        return meta, text
    head = text[4:end].split("\n")
    body = text[end + 5:]
    cur_list = None
    cur_item = None
    for line in head:
        if not line.strip() or line.lstrip().startswith("#"):
            continue
        if not line.startswith(" ") and not line.startswith("-"):
            k, _, v = line.partition(":")
            k, v = k.strip(), v.strip()
            if v == "":
                meta[k] = []
                cur_list = meta[k]
            else:
                meta[k] = unquote(v)
                cur_list = None
            cur_item = None
            continue
        s = line.strip()
        if cur_list is None:
            continue
        if s.startswith("- "):
            s = s[2:].strip()
            m = re.match(r"^([^:\s][^:]*):\s(.*)$", s) if not s.startswith('"') else None
            if m:
                cur_item = {m.group(1).strip(): unquote(m.group(2).strip())}
                cur_list.append(cur_item)
            else:
                cur_item = None
                cur_list.append(unquote(s))
        elif cur_item is not None:
            m = re.match(r"^([^:]+):\s?(.*)$", s)
            if m:
                cur_item[m.group(1).strip()] = unquote(m.group(2).strip())
    return meta, body


def unquote(v):
    if len(v) >= 2 and v[0] == '"' and v[-1] == '"':
        return v[1:-1].replace('\\"', '"')
    return v


def yaml_value(v):
    v = str(v)
    if v == "" or re.search(r'(^[\s\-"\[{>|*&!%@`#])|(: )|(\s$)', v):
        return '"' + v.replace('"', '\\"') + '"'
    return v


def dump_front(meta):
    out = ["---"]
    for k, v in meta.items():
        if isinstance(v, list):
            out.append(f"{k}:")
            for it in v:
                if isinstance(it, dict):
                    first = True
                    for kk, vv in it.items():
                        out.append(("  - " if first else "    ") + f"{kk}: {yaml_value(vv)}")
                        first = False
                else:
                    out.append(f"  - {yaml_value(it)}")
        else:
            out.append(f"{k}: {yaml_value(v)}")
    out.append("---")
    return "\n".join(out) + "\n"


# ---------------------------------------------------------------- MD 파서
IMG_RE = re.compile(r"!\[([^\]]*)\]\(([^)]*)\)(\{[^}]*\})?")


def parse_img_attr(a):
    if not a:
        return None
    m = re.search(r"너비\s*=\s*([0-9.]+)\s*mm", a)
    return float(m.group(1)) if m else None


def unent(s):
    return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", '"').replace("&amp;", "&")


def parse_inline(s):
    """문자열 → 인라인 토큰 목록."""
    toks = []
    bold = False
    v = "n"
    buf = []
    i = 0
    n = len(s)

    def flush():
        if buf:
            t = unent("".join(buf))
            if toks and toks[-1]["k"] == "t" and toks[-1]["b"] == bold and toks[-1]["v"] == v:
                toks[-1]["s"] += t
            else:
                toks.append({"k": "t", "s": t, "b": bold, "v": v})
            buf.clear()

    while i < n:
        c = s[i]
        if s.startswith("**", i):
            flush()
            bold = not bold
            i += 2
            continue
        if c == "<":
            m = re.match(r"<(/?)(sub|sup|br\s*/?)>", s[i:])
            if m:
                flush()
                tag = m.group(2)
                if tag.startswith("br"):
                    toks.append({"k": "br"})
                elif m.group(1):
                    v = "n"
                else:
                    v = tag
                i += len(m.group(0))
                continue
        if s.startswith("$$", i):
            j = s.find("$$", i + 2)
            if j > i:
                flush()
                toks.append({"k": "eq", "s": unent(s[i + 2:j])})
                i = j + 2
                continue
        if s.startswith("![", i):
            m = IMG_RE.match(s, i)
            if m:
                flush()
                toks.append({"k": "img", "cap": m.group(1), "src": m.group(2).strip(), "w": parse_img_attr(m.group(3))})
                i = m.end()
                continue
        if c == "\\" and i + 1 < n and s[i + 1] in "*|\\<$!#-[":
            buf.append(s[i + 1])
            i += 2
            continue
        buf.append(c)
        i += 1
    flush()
    return toks


def split_pipe_row(line):
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|") and not s.endswith("\\|"):
        s = s[:-1]
    cells, cur, i = [], [], 0
    while i < len(s):
        if s[i] == "\\" and i + 1 < len(s) and s[i + 1] == "|":
            cur.append("\\|")
            i += 2
            continue
        if s[i] == "|":
            cells.append("".join(cur).strip())
            cur = []
        else:
            cur.append(s[i])
        i += 1
    cells.append("".join(cur).strip())
    return cells


def cell_paras(content):
    parts = re.split(r"<br\s*/?>", content)
    return [parse_inline(p.strip()) for p in parts]


def parse_html_table(html):
    m = re.search(r"<table([^>]*)>", html)
    cls = ""
    if m:
        cm = re.search(r'class="([^"]*)"', m.group(1))
        cls = cm.group(1) if cm else ""
    rows = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", html, re.S):
        row = []
        for tag, attrs, content in re.findall(r"<(td|th)([^>]*)>(.*?)</\1>", tr, re.S):
            rs = re.search(r'rowspan="(\d+)"', attrs)
            cs = re.search(r'colspan="(\d+)"', attrs)
            row.append({"rs": int(rs.group(1)) if rs else 1, "cs": int(cs.group(1)) if cs else 1,
                        "th": tag == "th", "paras": cell_paras(content.strip())})
        rows.append(row)
    return {"cls": cls, "rows": rows}


def parse_md(text):
    meta, body = parse_front(text)
    lines = body.split("\n")
    blocks = []
    para = []
    pending_cap = None
    i = 0

    def end_para():
        if para:
            blocks.append({"t": "p", "inl": parse_inline(" ".join(x.strip() for x in para))})
            para.clear()

    while i < len(lines):
        line = lines[i]
        st = line.strip()
        if st.startswith("<!--"):
            end_para()
            j = i
            while j < len(lines) and "-->" not in lines[j]:
                j += 1
            comment = " ".join(lines[i:j + 1])
            if re.match(r"^\s*<!--\s*쪽나눔\s*-->\s*$", comment):
                blocks.append({"t": "pb"})
            i = j + 1
            continue
        if st == "":
            end_para()
            i += 1
            continue
        m = re.match(r"^(#{1,6})\s+(.*)$", st)
        if m:
            end_para()
            blocks.append({"t": "h", "lv": len(m.group(1)), "inl": parse_inline(m.group(2).strip())})
            i += 1
            continue
        m = re.match(r"^\[표\]\s*(.*)$", st)
        if m:
            end_para()
            pending_cap = m.group(1).strip()
            i += 1
            continue
        if st.startswith("|"):
            end_para()
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                cells = split_pipe_row(lines[i])
                if not all(re.match(r"^:?-{3,}:?$", c) for c in cells):
                    rows.append(cells)
                i += 1
            trows = []
            for ri, r in enumerate(rows):
                trows.append([{"rs": 1, "cs": 1, "th": ri == 0, "paras": cell_paras(c)} for c in r])
            blocks.append({"t": "tbl", "cap": pending_cap, "cls": "", "rows": trows})
            pending_cap = None
            continue
        if st.startswith("<table"):
            end_para()
            buf = []
            depth = 0
            while i < len(lines):
                buf.append(lines[i])
                depth += lines[i].count("<table") - lines[i].count("</table>")
                i += 1
                if depth <= 0:
                    break
            t = parse_html_table("\n".join(buf))
            blocks.append({"t": "tbl", "cap": pending_cap, "cls": t["cls"], "rows": t["rows"]})
            pending_cap = None
            continue
        m = re.match(r"^( *)[-*]\s+(.*)$", line)
        if m:
            end_para()
            blocks.append({"t": "li", "d": min(len(m.group(1)) // 2, 2), "inl": parse_inline(m.group(2).strip())})
            i += 1
            continue
        m = IMG_RE.fullmatch(st)
        if m:
            end_para()
            blocks.append({"t": "img", "cap": m.group(1).strip(), "src": m.group(2).strip(), "w": parse_img_attr(m.group(3))})
            i += 1
            continue
        para.append(line)
        i += 1
    end_para()
    return meta, blocks


# ---------------------------------------------------------------- 번호
def circled(n):
    return chr(0x2460 + n - 1) if 1 <= n <= 20 else f"({n})"


GA = "가나다라마바사아자차카타파하"


def fmt_number(fmt, counters):
    def rep(m):
        k = int(m.group(1))
        n = counters[k] if k < len(counters) else 0
        kind = m.group(2)
        if kind == "원":
            return circled(n)
        if kind == "가":
            return GA[n - 1] if 1 <= n <= len(GA) else str(n)
        return str(n)

    return re.sub(r"\{(\d)(?::(원|가))?\}", rep, fmt)


# ---------------------------------------------------------------- 생성
class Gen:
    def __init__(self, ids, cfg, images):
        self.ids = ids
        self.cfg = cfg
        self.images = images  # src → bytes 또는 None
        self.out = []
        self.counters = [0] * 7
        self.level = 0
        self.fig = 0
        self.tbl = 0
        self.oid = 1000
        self.z = 100
        self.pb = False
        self.bins = []  # (id, 파일명, bytes, mediatype)
        self.bin_by_src = {}
        self.warn = []
        self.text_w = iround(cfg["본문폭mm"] * 7200 / 25.4)

    def nid(self):
        self.oid += 1
        self.z += 1
        return self.oid, self.z

    # ---- 글자
    def cp(self, role, b, v):
        return self.ids["charPr"][f"{role}_{'b' if b else 'n'}_{v}"]

    def runs(self, toks, role, force_bold=False, cell_w=None):
        x = []
        for t in toks:
            if t["k"] == "t":
                if t["s"] == "":
                    continue
                x.append(f'<hp:run charPrIDRef="{self.cp(role, t["b"] or force_bold, t["v"])}"><hp:t>{esc(t["s"])}</hp:t></hp:run>')
            elif t["k"] == "br":
                x.append(f'<hp:run charPrIDRef="{self.cp(role, False, "n")}"><hp:t><hp:lineBreak/></hp:t></hp:run>')
            elif t["k"] == "eq":
                x.append(f'<hp:run charPrIDRef="{self.cp(role, False, "n")}">{self.equation(t["s"])}</hp:run>')
            elif t["k"] == "img":
                x.append(self.img_run(t, cell_w))
        return "".join(x)

    def para(self, pp, st, inner):
        pb = "1" if self.pb else "0"
        self.pb = False
        return (f'<hp:p id="0" paraPrIDRef="{self.ids["paraPr"][pp]}" styleIDRef="{self.ids["style"][st]}" '
                f'pageBreak="{pb}" columnBreak="0" merged="0">{inner}</hp:p>')

    def equation(self, script):
        i, z = self.nid()
        w = max(1000, len(script) * 550)
        return (f'<hp:equation id="{i}" zOrder="{z}" numberingType="EQUATION" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" '
                f'lock="0" dropcapstyle="None" version="Equation Version 60" baseLine="85" textColor="#000000" baseUnit="1100" '
                f'lineMode="CHAR" font="HYhwpEQ"><hp:sz width="{w}" widthRelTo="ABSOLUTE" height="1600" heightRelTo="ABSOLUTE" protect="0"/>'
                f'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" '
                f'horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
                f'<hp:outMargin left="56" right="56" top="0" bottom="0"/><hp:script>{esc(script)}</hp:script></hp:equation>')

    # ---- 그림
    def bin_for(self, src):
        if src in self.bin_by_src:
            return self.bin_by_src[src]
        data = None if src.startswith("사진:") else self.images.get(src)
        if not data:
            self.bin_by_src[src] = None
            return None
        sz = image_size(data)
        if not sz:
            self.bin_by_src[src] = None
            return None
        n = len(self.bins) + 3  # image1, image2 는 표지·머리말 로고
        ext = sz[2]
        bid = f"image{n}"
        self.bins.append((bid, f"BinData/{bid}.{ext}", data, "image/" + ext))
        self.bin_by_src[src] = (bid, sz[0], sz[1])
        return self.bin_by_src[src]

    def img_run(self, t, max_w=None):
        b = self.bin_for(t["src"])
        role = "warn"
        if not b:
            name = t["src"][3:] if t["src"].startswith("사진:") else t["src"]
            self.warn.append(f"사진 없음: {name}")
            return f'<hp:run charPrIDRef="{self.cp(role, False, "n")}"><hp:t>{esc("[확인 필요: 사진 없음 - " + name + "]")}</hp:t></hp:run>'
        bid, pw, ph = b
        mm = t["w"] if t["w"] else self.cfg["그림기본너비mm"]
        W = iround(mm * 7200 / 25.4)
        limit = max_w if max_w else self.text_w
        if W > limit:
            W = limit
        H = iround(W * ph / pw)
        max_h = iround(200 * 7200 / 25.4)
        if H > max_h:
            H = max_h
            W = iround(H * pw / ph)
        k = iround(7200 / self.cfg["그림해상도dpi"])
        ow, oh = pw * k, ph * k
        i, z = self.nid()
        sx = scale6(W, ow)
        sy = scale6(H, oh)
        return (f'<hp:run charPrIDRef="{self.cp("body", False, "n")}"><hp:pic id="{i}" zOrder="{z}" numberingType="PICTURE" textWrap="TOP_AND_BOTTOM" '
                f'textFlow="BOTH_SIDES" lock="0" dropcapstyle="None" href="" groupLevel="0" instid="{i}" reverse="0">'
                f'<hp:offset x="0" y="0"/><hp:orgSz width="{ow}" height="{oh}"/><hp:curSz width="{W}" height="{H}"/>'
                f'<hp:flip horizontal="0" vertical="0"/><hp:rotationInfo angle="0" centerX="{W // 2}" centerY="{H // 2}" rotateimage="1"/>'
                f'<hp:renderingInfo><hc:transMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/>'
                f'<hc:scaMatrix e1="{sx}" e2="0" e3="0" e4="0" e5="{sy}" e6="0"/><hc:rotMatrix e1="1" e2="0" e3="0" e4="0" e5="1" e6="0"/></hp:renderingInfo>'
                f'<hc:img binaryItemIDRef="{bid}" bright="0" contrast="0" effect="REAL_PIC" alpha="0"/>'
                f'<hp:imgRect><hc:pt0 x="0" y="0"/><hc:pt1 x="{ow}" y="0"/><hc:pt2 x="{ow}" y="{oh}"/><hc:pt3 x="0" y="{oh}"/></hp:imgRect>'
                f'<hp:imgClip left="0" right="{ow}" top="0" bottom="{oh}"/><hp:inMargin left="0" right="0" top="0" bottom="0"/>'
                f'<hp:imgDim dimwidth="{ow}" dimheight="{oh}"/><hp:effects/>'
                f'<hp:sz width="{W}" widthRelTo="ABSOLUTE" height="{H}" heightRelTo="ABSOLUTE" protect="0"/>'
                f'<hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" holdAnchorAndSO="0" vertRelTo="PARA" '
                f'horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
                f'<hp:outMargin left="0" right="0" top="0" bottom="0"/></hp:pic></hp:run>')

    # ---- 표
    def table(self, blk):
        rows = blk["rows"]
        layout = blk.get("cls") == "배치"
        # 격자 배치
        occ = {}
        placed = []
        ncol = 0
        for r, row in enumerate(rows):
            c = 0
            for cell in row:
                while (r, c) in occ:
                    c += 1
                for dr in range(cell["rs"]):
                    for dc in range(cell["cs"]):
                        occ[(r + dr, c + dc)] = True
                placed.append((r, c, cell))
                c += cell["cs"]
                ncol = max(ncol, c)
        nrow = len(rows)
        for (r, c) in list(occ.keys()):
            nrow = max(nrow, r + 1)
        for r in range(nrow):
            for c in range(ncol):
                if (r, c) not in occ:
                    occ[(r, c)] = True
                    placed.append((r, c, {"rs": 1, "cs": 1, "th": False, "paras": [[]]}))
        if ncol == 0:
            return ""
        # 열 너비: 병합 없는 칸 글자 수 비례
        wts = [4] * ncol
        for (r, c, cell) in placed:
            if cell["cs"] == 1:
                ln = max([inl_len(p) for p in cell["paras"]] + [0])
                wts[c] = max(wts[c], min(ln, 30))
        total = self.text_w - 280
        sw = sum(wts)
        widths = [total * w // sw for w in wts]
        widths[-1] += total - sum(widths)
        # 행 높이(한글이 열 때 다시 계산하는 것으로 추정, 미검증)
        rh = [0] * nrow
        for (r, c, cell) in placed:
            if cell["rs"] == 1:
                rh[r] = max(rh[r], 282 + 1700 * max(1, len(cell["paras"])))
        rh = [h if h else 1982 for h in rh]
        placed.sort(key=lambda x: (x[0], x[1]))
        i, z = self.nid()
        bf_tbl = self.ids["borderFill"]["none" if layout else "cell"]
        x = [f'<hp:tbl id="{i}" zOrder="{z}" numberingType="TABLE" textWrap="TOP_AND_BOTTOM" textFlow="BOTH_SIDES" lock="0" '
             f'dropcapstyle="None" pageBreak="CELL" repeatHeader="1" rowCnt="{nrow}" colCnt="{ncol}" cellSpacing="0" '
             f'borderFillIDRef="{bf_tbl}" noAdjust="0"><hp:sz width="{total}" widthRelTo="ABSOLUTE" height="{sum(rh)}" '
             f'heightRelTo="ABSOLUTE" protect="0"/><hp:pos treatAsChar="1" affectLSpacing="0" flowWithText="1" allowOverlap="0" '
             f'holdAnchorAndSO="0" vertRelTo="PARA" horzRelTo="PARA" vertAlign="TOP" horzAlign="LEFT" vertOffset="0" horzOffset="0"/>'
             f'<hp:outMargin left="140" right="140" top="140" bottom="140"/><hp:inMargin left="140" right="140" top="140" bottom="140"/>']
        for r in range(nrow):
            x.append("<hp:tr>")
            for (rr, c, cell) in placed:
                if rr != r:
                    continue
                w = sum(widths[c:c + cell["cs"]])
                h = sum(rh[r:r + cell["rs"]])
                head = cell["th"] and not layout
                bf = self.ids["borderFill"]["none" if layout else ("head" if head else "cell")]
                ps = []
                for p in cell["paras"]:
                    ps.append(self.para("cell", "표", self.runs(p, "table", force_bold=head, cell_w=w - 280)))
                x.append(f'<hp:tc name="" header="{1 if head else 0}" hasMargin="0" protect="0" editable="0" dirty="0" borderFillIDRef="{bf}">'
                         f'<hp:subList id="" textDirection="HORIZONTAL" lineWrap="BREAK" vertAlign="CENTER" linkListIDRef="0" '
                         f'linkListNextIDRef="0" textWidth="0" textHeight="0" hasTextRef="0" hasNumRef="0">{"".join(ps)}</hp:subList>'
                         f'<hp:cellAddr colAddr="{c}" rowAddr="{r}"/><hp:cellSpan colSpan="{cell["cs"]}" rowSpan="{cell["rs"]}"/>'
                         f'<hp:cellSz width="{w}" height="{h}"/><hp:cellMargin left="140" right="140" top="140" bottom="140"/></hp:tc>')
            x.append("</hp:tr>")
        x.append("</hp:tbl>")
        return "".join(x)

    # ---- 블록
    def render(self, blocks):
        fmts = self.cfg["번호형식"]
        bullets = self.cfg["글머리표"]
        for b in blocks:
            t = b["t"]
            if t == "pb":
                self.pb = True
            elif t == "h":
                lv = b["lv"]
                self.counters[lv] += 1
                for k in range(lv + 1, 7):
                    self.counters[k] = 0
                num = fmt_number(fmts[lv - 1], self.counters)
                role = "chapter" if lv == 1 else "body"
                bold = lv <= 2
                inner = f'<hp:run charPrIDRef="{self.cp(role, bold, "n")}"><hp:t>{esc(num + " ")}</hp:t></hp:run>' + self.runs(b["inl"], role, force_bold=bold)
                self.out.append(self.para(f"h{lv}", f"h{lv}", inner))
                self.level = lv
            elif t == "p":
                self.out.append(self.para(f"body{self.level}", "본문", self.runs(b["inl"], "body")))
            elif t == "li":
                d = b["d"]
                ch = bullets[d] if d < len(bullets) else bullets[-1]
                inner = f'<hp:run charPrIDRef="{self.cp("body", False, "n")}"><hp:t>{esc(ch + " ")}</hp:t></hp:run>' + self.runs(b["inl"], "body")
                self.out.append(self.para(f"bullet{self.level}_{d}", "글머리표", inner))
            elif t == "img":
                self.out.append(self.para("figure", "그림", self.img_run(b)))
                if b["cap"]:
                    self.fig += 1
                    cap = self.cfg["그림캡션형식"].replace("{n}", str(self.fig)).replace("{캡션}", b["cap"])
                    self.out.append(self.para("caption_fig", "그림캡션", self.runs(parse_inline(cap), "caption")))
            elif t == "tbl":
                if b.get("cap"):
                    self.tbl += 1
                    cap = self.cfg["표캡션형식"].replace("{n}", str(self.tbl)).replace("{캡션}", b["cap"])
                    self.out.append(self.para("caption_tbl", "표캡션", self.runs(parse_inline(cap), "caption")))
                tx = self.table(b)
                if tx:
                    self.out.append(self.para("tablepara", "본문", f'<hp:run charPrIDRef="{self.cp("body", False, "n")}">{tx}<hp:t/></hp:run>'))
        return "".join(self.out)


def scale6(a, b):
    """a/b 를 소수 6자리 문자열로(정수 연산, JS 와 동일)."""
    q = (a * 1000000 + b // 2) // b
    return f"{q // 1000000}.{q % 1000000:06d}"


def inl_len(toks):
    n = 0
    for t in toks:
        if t["k"] == "t":
            n += len(t["s"])
        elif t["k"] == "img":
            n += 10
        elif t["k"] == "eq":
            n += 6
    return n


def body_xml(md_text, ids, cfg, images):
    meta, blocks = parse_md(md_text)
    g = Gen(ids, cfg, images)
    xml = g.render(blocks)
    return meta, xml, g


def fill_placeholders(s, values):
    for k, v in values.items():
        s = s.replace("{" + k + "}", esc(str(v)))
    return s


def meta_str(meta, k):
    v = meta.get(k, "")
    return v if isinstance(v, str) else ""


def build_entries(md_text, images, entries, order, ids, cfg, now_iso):
    """양식 항목(entries: 이름→bytes)에 본문·그림·표지 값을 채운다. (entries, order, meta, 경고목록)
    HTML 판 engine.js 의 buildEntries 와 같은 결과를 내야 한다."""
    entries, order = dict(entries), list(order)
    meta, xml, g = body_xml(md_text, ids, cfg, images)
    vals = {k: meta_str(meta, k) for k in META_KEYS}
    vals["제목"] = (vals["항목명"] + " 시험지침서").strip()
    vals["수정일시"] = now_iso
    for name in ("Contents/section0.xml", "Contents/section1.xml", "Contents/content.hpf", "Preview/PrvText.txt"):
        s = entries[name].decode("utf-8")
        if name == "Contents/section1.xml":
            s = s.replace("<!--본문-->", xml)
        if name == "Contents/content.hpf" and g.bins:
            items = "".join(f'<opf:item id="{bid}" href="{href}" media-type="{mt}" isEmbeded="1"/>' for bid, href, _, mt in g.bins)
            s = s.replace("</opf:manifest>", items + "</opf:manifest>")
        entries[name] = fill_placeholders(s, vals).encode("utf-8")
    for bid, href, data, mt in g.bins:
        entries[href] = data
        order.append(href)
    return entries, order, meta, g.warn


def build_hwpx(md_text, images, template_bytes=None, ids=None, cfg=None, now_iso="2026-01-01T00:00:00Z"):
    """정규 MD → (hwpx bytes, meta, 경고목록)."""
    template_bytes = template_bytes or TEMPLATE_PATH.read_bytes()
    ids = ids or load_json(IDS_PATH)
    cfg = cfg or load_json(CONFIG_PATH)
    entries, order = read_zip(template_bytes)
    entries, order, meta, warn = build_entries(md_text, images, entries, order, ids, cfg, now_iso)
    return write_hwpx(entries, order), meta, warn


def image_sources(blocks):
    """MD 블록에서 사진 경로(사진: 자리 제외) 목록."""
    out = []

    def add(src):
        if src and not src.startswith("사진:") and src not in out:
            out.append(src)

    def walk(toks):
        for t in toks:
            if t["k"] == "img":
                add(t["src"])

    for b in blocks:
        if b["t"] == "img":
            add(b["src"])
        elif b["t"] == "tbl":
            for row in b["rows"]:
                for cell in row:
                    for p in cell["paras"]:
                        walk(p)
        elif "inl" in b:
            walk(b["inl"])
    return out


def output_name(meta, cfg, today, md_stem=""):
    num = meta_str(meta, "문서번호")
    m = re.search(r"-([0-9]+(?:-[0-9]+)?)$", num)
    if m:
        no = m.group(1)
    else:
        m2 = re.match(r"^(\d+(?:-\d+)?)", md_stem)
        no = m2.group(1) if m2 else "00"
    name = (cfg["출력파일명형식"].replace("{번호}", no).replace("{항목명}", meta_str(meta, "항목명") or md_stem)
            .replace("{개정번호}", meta_str(meta, "개정번호") or "0").replace("{날짜}", today))
    return re.sub(r'[\\/:*?"<>|]', "_", name)
