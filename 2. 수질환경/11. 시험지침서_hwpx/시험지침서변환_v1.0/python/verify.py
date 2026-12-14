"""회귀 검증: 원본 hwpx → (재추출) MD → (생성) hwpx 를 비교한다.

실행: python python/verify.py [원본폴더]
- 원본폴더 기본값: 이 도구 폴더의 상위(11. 시험지침서_hwpx). _정규md·_출력hwpx 는 건드리지 않는다.
  추출·생성은 임시 폴더에서 하고 끝나면 지운다.
- 비교 범위: 표지(section0)와 머리말·꼬리말을 뺀 본문.
- 비교 항목: 공백 뺀 글자 수, 문단 맨 앞 번호·글머리표·캡션 머리만 뺀 본문 글자 구성(숫자 포함),
  최상위 표 수, 표별 칸 수, 그림 수, 수식 수. 글자의 순서와 서식(굵게·첨자)은 비교하지 않는다.
- 판정:
    같음          차이 없음
    의도된 차이    번호·캡션 머리 다시 매김, 중첩표 펼침, 빈 칸 채움처럼 설계상 생기는 차이만 있음
    손실 의심      본문 숫자가 한 글자라도 줄었거나, 글자가 0.5% 넘게 줄었거나, 표·그림·수식이 줄었음
- 결과: 원본폴더/_출력hwpx/검증결과_YYYY-MM-DD.xlsx (+ 화면 출력)
"""
import datetime as dt
import re
import sys
import tempfile
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hwpxkit as K  # noqa: E402
import extract as X  # noqa: E402
import xlsxmini  # noqa: E402

HP = X.HP
SKIP_TAGS = {"header", "footer"}
LOSS_LIMIT = 0.005  # 번호·기호를 뺀 글자가 이 비율보다 많이 줄면 손실 의심
# 문단 맨 앞의 번호·글머리표·캡션 머리(추출기가 지우고 생성기가 다시 붙이는 부분)만 지우고 나머지 글자는 숫자까지 모두 비교한다.
PREFIX = re.compile(r"^\s*(?:(?:Table|Fig\.?|Figure)\s*\d*\s*[.):>]?|(?:그림|표)\s*\d+\s*[.):>]?|\(\d{1,2}\)|\d{1,2}\)|\d{1,2}(?:\.\d{1,2}){0,3}\.?(?!\d)|[①-⑳]|\[\d{1,2}\]|[가-하][.)]|\([가-하]\)|[•●○◦▪■□◆◇▶▷►\-–·])\s*")
WARN = re.compile(r"\[확인 필요:[^\]]*\]")


def walk(el, out):
    """머리말·꼬리말을 뺀 하위 요소를 모은다."""
    for ch in el:
        tag = ch.tag.split("}")[-1]
        if tag in SKIP_TAGS:
            continue
        out.append(ch)
        walk(ch, out)
    return out


def tbl_depth(tbl, parents):
    d, p = 0, parents.get(tbl)
    while p is not None:
        if p.tag == HP + "tbl":
            d += 1
        p = parents.get(p)
    return d


def para_text(p):
    """문단 자신의 글자(표·글상자 안 문단은 따로 센다)."""
    s = "".join("".join(t.itertext()) for r in p.findall(HP + "run") for t in r.findall(HP + "t"))
    s = WARN.sub("", s)
    for _ in range(2):
        s = PREFIX.sub("", s, count=1)
    return s


def measure(section_xmls):
    body, text, tops, nested, cells, pics, eqs = [], [], 0, 0, [], 0, 0
    for xml in section_xmls:
        root = ET.fromstring(xml)
        parents = {c: p for p in root.iter() for c in p}
        for el in walk(root, []):
            tag = el.tag.split("}")[-1]
            if tag == "t":
                text.append("".join(el.itertext()))
            elif tag == "p":
                body.append(para_text(el))
            elif tag == "tbl":
                if tbl_depth(el, parents) == 0:
                    tops += 1
                    cells.append(len(el.findall(f"{HP}tr/{HP}tc")))
                else:
                    nested += 1
            elif tag == "pic":
                pics += 1
            elif tag == "equation":
                eqs += 1
    s = re.sub(r"\s+", "", "".join(text))
    return {"글자": len(s), "구성": Counter(re.sub(r"\s+", "", "".join(body))), "표": tops, "중첩표": nested, "칸": cells, "그림": pics, "수식": eqs}


def compare(src, cfg, ids, template, tmp):
    doc_dir = tmp / K.nfc(src.stem)
    doc_dir.mkdir(parents=True, exist_ok=True)
    doc = X.Doc(src, doc_dir)
    md, meta, issues = doc.run()
    if len(doc.secs) == 1:
        return {"판정": "비교 제외", "설명": "표 문서(생성 대상 아님)"}
    images = {}
    _, blocks = K.parse_md(md)
    for s in K.image_sources(blocks):
        p = doc_dir / s
        if p.is_file():
            images[s] = p.read_bytes()
    data, _, warns = K.build_hwpx(md, images, template, ids, cfg, "2026-01-01T00:00:00Z")
    gen, _ = K.read_zip(data)
    a = measure([doc.entries[n] for n in doc.secs[1:]])
    b = measure([gen["Contents/section1.xml"]])
    lost = a["구성"] - b["구성"]
    added = b["구성"] - a["구성"]
    n_lost, n_added = sum(lost.values()), sum(added.values())
    base = max(1, sum(a["구성"].values()))
    why, bad = [], []
    d_lost = sum(v for c, v in lost.items() if c.isdigit())
    if d_lost:
        bad.append(f"숫자 {d_lost}자 줄어듦(본문 수치 확인 필요)")
    if a["글자"] != b["글자"]:
        why.append(f"글자 {a['글자']}→{b['글자']}")
    if n_lost:
        msg = f"문단 앞 번호를 뺀 글자 {n_lost}자 줄어듦({n_lost / base:.2%}): " + "".join(c for c, _ in lost.most_common(15))
        (bad if n_lost / base > LOSS_LIMIT else why).append(msg)
    if n_added:
        why.append(f"늘어난 글자 {n_added}자: " + "".join(c for c, _ in added.most_common(15)))
    # 표: 중첩표는 글자로 펼치므로 최상위 표만 비교
    if a["표"] != b["표"]:
        bad.append(f"표 {a['표']}→{b['표']}")
    elif a["칸"] != b["칸"]:
        diff = [f"{i + 1}번 {x}→{y}" for i, (x, y) in enumerate(zip(a["칸"], b["칸"])) if x != y]
        why.append("칸 수 다름(빈 칸 채움·병합 정리): " + ", ".join(diff[:6]))
    if a["중첩표"]:
        why.append(f"중첩표 {a['중첩표']}개는 글자로 펼침")
    if b["그림"] < a["그림"]:
        bad.append(f"그림 {a['그림']}→{b['그림']}")
    elif b["그림"] != a["그림"]:
        why.append(f"그림 {a['그림']}→{b['그림']}")
    if b["수식"] < a["수식"]:
        bad.append(f"수식 {a['수식']}→{b['수식']}")
    if warns:
        why.append("생성 경고: " + " / ".join(warns))
    verdict = "손실 의심" if bad else "의도된 차이" if why else "같음"
    return {"판정": verdict, "설명": " | ".join(bad + why),
            "원본글자": str(a["글자"]), "생성글자": str(b["글자"]), "글자손실": str(n_lost),
            "원본표": str(a["표"]), "생성표": str(b["표"]), "중첩표": str(a["중첩표"]),
            "원본그림": str(a["그림"]), "생성그림": str(b["그림"]), "원본수식": str(a["수식"]), "생성수식": str(b["수식"])}


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    root = Path(args[0]) if args else K.TOOL_DIR.parent
    cfg = K.load_json(K.CONFIG_PATH)
    ids = K.load_json(K.IDS_PATH)
    template = K.TEMPLATE_PATH.read_bytes()
    rows = []
    with tempfile.TemporaryDirectory() as td:
        for src in X.find_sources(root):
            rel = K.nfc(str(src.relative_to(root)))
            try:
                r = compare(src, cfg, ids, template, Path(td))
            except Exception as ex:  # 한 문서 실패가 전체를 멈추지 않게
                r = {"판정": "실패", "설명": repr(ex)}
            r["파일"] = rel
            rows.append(r)
            print(f"[{r['판정']}] {rel}\n    {r.get('설명', '')}")
    cols = ["파일", "판정", "원본글자", "생성글자", "글자손실", "원본표", "생성표", "중첩표", "원본그림", "생성그림", "원본수식", "생성수식", "설명"]
    out = root / "_출력hwpx"
    out.mkdir(exist_ok=True)
    x = xlsxmini.write(out / f"검증결과_{dt.date.today().isoformat()}.xlsx", cols, [[r.get(c, "") for c in cols] for r in rows])
    cnt = Counter(r["판정"] for r in rows)
    print("요약:", dict(cnt), "→", x)
    return 1 if cnt.get("손실 의심") or cnt.get("실패") else 0


if __name__ == "__main__":
    sys.exit(main())
