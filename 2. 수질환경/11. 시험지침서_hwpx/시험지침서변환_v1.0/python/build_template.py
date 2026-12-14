"""기준양식(27_암모니아성질소) hwpx 로 template/template.hwpx 와 template/ids.json 을 만든다.

실행: python python/build_template.py [기준양식.hwpx 경로]
- 원본 파일은 읽기만 한다.
- 기존 스타일 121개는 그대로 두고(ID 참조가 깨지지 않게), 생성기가 쓰는 '지침_' 스타일과
  글자모양·문단모양·테두리를 뒤에 덧붙인다. 생성기는 ids.json 에 적힌 새 ID 만 쓴다.
- 표지와 머리말의 값은 {문서번호} 같은 자리표시로 바꾼다.
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hwpxkit as K  # noqa: E402

DEFAULT_REF = K.TOOL_DIR.parent / "27_암모니아성질소(20261126).hwpx"

COVER_REPL = [  # (원래 글자, 자리표시) — 표지(section0) 의 <hp:t> 값과 정확히 같아야 함
    ("암모니아성질소 시험지침서", "{항목명} 시험지침서"),
    ("문서번호  NGIHE-QI-수질-27", "문서번호  {문서번호}"),
    ("2014. 10. 31.", "{제정일자}"),
    ("2026. 11. 26.", "{개정일자}"),
    ("  5", "  {개정번호}"),
    ("수질환경팀", "{작성팀}"),
    ("김 현", "{작성자}"),
]
HEADER_REPL = [  # 머리말 표
    ("NGIHE-QI-수질-27", "{문서번호}"),
    ("2014. 10. 31.", "{제정일자}"),
    ("암모니아성질소", "{항목명}"),
    ("2026 11. 26.", "{개정일자}"),
    ("5", "{개정번호}"),
]


def replace_t(s, old, new, where):
    tag = f"<hp:t>{old}</hp:t>"
    n = s.count(tag)
    if n != 1:
        raise SystemExit(f"[{where}] '{old}' 가 {n}번 나옵니다(1번이어야 함). 기준양식이 바뀌었는지 확인하세요.")
    return s.replace(tag, f"<hp:t>{new}</hp:t>")


def para_pr(i, align, left=0, intent=0, prev=0, nxt=0, ls=160, keep=0):
    def m(k):
        return (f'<hh:margin><hc:intent value="{intent * k}" unit="HWPUNIT"/><hc:left value="{left * k}" unit="HWPUNIT"/>'
                f'<hc:right value="0" unit="HWPUNIT"/><hc:prev value="{prev * k}" unit="HWPUNIT"/><hc:next value="{nxt * k}" unit="HWPUNIT"/>'
                f'</hh:margin><hh:lineSpacing type="PERCENT" value="{ls}" unit="HWPUNIT"/>')
    return (f'<hh:paraPr id="{i}" tabPrIDRef="0" condense="0" fontLineHeight="0" snapToGrid="0" suppressLineNumbers="0" checked="0">'
            f'<hh:align horizontal="{align}" vertical="BASELINE"/><hh:heading type="NONE" idRef="0" level="0"/>'
            f'<hh:breakSetting breakLatinWord="KEEP_WORD" breakNonLatinWord="KEEP_WORD" widowOrphan="0" keepWithNext="{keep}" keepLines="0" '
            f'pageBreakBefore="0" lineWrap="BREAK"/><hh:autoSpacing eAsianEng="0" eAsianNum="0"/>'
            f'<hp:switch><hp:case hp:required-namespace="http://www.hancom.co.kr/hwpml/2016/HwpUnitChar">{m(1)}</hp:case>'
            f'<hp:default>{m(2)}</hp:default></hp:switch>'
            f'<hh:border borderFillIDRef="{BF_PARA}" offsetLeft="0" offsetRight="0" offsetTop="0" offsetBottom="0" connect="0" ignoreMargin="0"/></hh:paraPr>')


def char_pr(i, pt, bold, color, v):
    return (f'<hh:charPr id="{i}" height="{int(round(pt * 100))}" textColor="{color}" shadeColor="none" useFontSpace="0" useKerning="0" '
            f'symMark="NONE" borderFillIDRef="{BF_PARA}"><hh:fontRef hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
            f'<hh:ratio hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
            f'<hh:spacing hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
            f'<hh:relSz hangul="100" latin="100" hanja="100" japanese="100" other="100" symbol="100" user="100"/>'
            f'<hh:offset hangul="0" latin="0" hanja="0" japanese="0" other="0" symbol="0" user="0"/>'
            + ("<hh:bold/>" if bold else "")
            + '<hh:underline type="NONE" shape="SOLID" color="#000000"/><hh:strikeout shape="NONE" color="#000000"/>'
              '<hh:outline type="NONE"/><hh:shadow type="NONE" color="#C0C0C0" offsetX="10" offsetY="10"/>'
            + ("<hh:subscript/>" if v == "sub" else "<hh:supscript/>" if v == "sup" else "")
            + "</hh:charPr>")


def border_fill(i, kind, fill=None):
    t = "NONE" if kind == "none" else "SOLID"
    b = "".join(f'<hh:{s}Border type="{t}" width="0.12 mm" color="#000000"/>' for s in ("left", "right", "top", "bottom"))
    f = f'<hc:fillBrush><hc:winBrush faceColor="{fill}" hatchColor="#000000" alpha="0"/></hc:fillBrush>' if fill else ""
    return (f'<hh:borderFill id="{i}" threeD="0" shadow="0" centerLine="NONE" breakCellSeparateLine="0">'
            f'<hh:slash type="NONE" Crooked="0" isCounter="0"/><hh:backSlash type="NONE" Crooked="0" isCounter="0"/>{b}'
            f'<hh:diagonal type="SOLID" width="0.1 mm" color="#000000"/>{f}</hh:borderFill>')


BF_PARA = 5  # 기준양식에서 문단·글자 테두리로 쓰는 '없음' 테두리


def append_items(h, container, item, new_xml):
    ids = [int(x) for x in re.findall(rf'<hh:{item} id="(\d+)"', h)]
    m = re.search(rf'<hh:{container} itemCnt="(\d+)">', h)
    cnt = int(m.group(1))
    if cnt != len(ids) or ids != list(range(len(ids))):
        raise SystemExit(f"{container} ID 가 0부터 연속이 아닙니다. 기준양식을 확인하세요.")
    h = h.replace(m.group(0), f'<hh:{container} itemCnt="{cnt + len(new_xml)}">')
    return h.replace(f"</hh:{container}>", "".join(new_xml) + f"</hh:{container}>"), cnt


def main():
    ref = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_REF
    cfg = K.load_json(K.CONFIG_PATH)
    entries, order = K.read_zip(ref)
    h = entries["Contents/header.xml"].decode("utf-8")
    ids = {"기준양식": K.nfc(ref.name), "charPr": {}, "paraPr": {}, "borderFill": {}, "style": {}}

    # 테두리
    start = len(re.findall(r'<hh:borderFill id="', h))
    bfs = [("cell", None), ("head", cfg["표머리행배경색"]), ("none", None)]
    xml = []
    for k, (name, fill) in enumerate(bfs):
        ids["borderFill"][name] = start + k + 1  # borderFill 은 1부터 번호
        xml.append(border_fill(start + k + 1, "none" if name == "none" else "solid", fill))
    # borderFill 은 id 가 1부터 시작하므로 별도 처리
    bids = [int(x) for x in re.findall(r'<hh:borderFill id="(\d+)"', h)]
    m = re.search(r'<hh:borderFills itemCnt="(\d+)">', h)
    if int(m.group(1)) != len(bids) or bids != list(range(1, len(bids) + 1)):
        raise SystemExit("borderFill ID 가 1부터 연속이 아닙니다.")
    h = h.replace(m.group(0), f'<hh:borderFills itemCnt="{len(bids) + len(xml)}">').replace("</hh:borderFills>", "".join(xml) + "</hh:borderFills>")

    # 글자모양
    pt = cfg["글자크기pt"]
    roles = [("body", pt["본문"], "#000000"), ("chapter", pt["장"], "#000000"), ("table", pt["표"], "#000000"),
             ("caption", pt["캡션"], "#000000"), ("warn", pt["확인필요"], cfg["확인필요글자색"])]
    cps = []
    for role, size, color in roles:
        for b in ("n", "b"):
            for v in ("n", "sub", "sup"):
                cps.append((f"{role}_{b}_{v}", size, b == "b", color, v))
    m = re.search(r'<hh:charProperties itemCnt="(\d+)">', h)
    base = int(m.group(1))
    h, base = append_items(h, "charProperties", "charPr", [char_pr(base + k, s, bo, c, v) for k, (_, s, bo, c, v) in enumerate(cps)])
    for k, (key, *_r) in enumerate(cps):
        ids["charPr"][key] = base + k

    # 문단모양
    ind = cfg["들여쓰기HWPUNIT"]
    hang = cfg["글머리표내어쓰기HWPUNIT"]
    lsb, lst = cfg["줄간격퍼센트"]["본문"], cfg["줄간격퍼센트"]["표"]
    pps = []
    for lv in range(1, 7):
        pps.append((f"h{lv}", dict(align="JUSTIFY", left=ind * max(0, lv - 1), prev={1: 1200, 2: 600}.get(lv, 200), nxt=200, ls=lsb, keep=1)))
    for d in range(0, 7):
        pps.append((f"body{d}", dict(align="JUSTIFY", left=ind * d, nxt=200, ls=lsb)))
        for k in range(3):
            pps.append((f"bullet{d}_{k}", dict(align="JUSTIFY", left=ind * d + hang * (k + 1), intent=-hang, nxt=100, ls=lsb)))
    pps += [("figure", dict(align="CENTER", prev=200, nxt=100, ls=100)),
            ("caption_fig", dict(align="CENTER", nxt=400, ls=lsb)),
            ("caption_tbl", dict(align="CENTER", prev=200, nxt=100, ls=lsb, keep=1)),
            ("tablepara", dict(align="CENTER", nxt=300, ls=100)),
            ("cell", dict(align="CENTER", ls=lst))]
    m = re.search(r'<hh:paraProperties itemCnt="(\d+)">', h)
    base = int(m.group(1))
    h, base = append_items(h, "paraProperties", "paraPr", [para_pr(base + k, **kw) for k, (_, kw) in enumerate(pps)])
    for k, (key, _) in enumerate(pps):
        ids["paraPr"][key] = base + k

    # 스타일
    names = [("h1", "지침_장", "h1", "chapter_b_n"), ("h2", "지침_절", "h2", "body_b_n"), ("h3", "지침_항", "h3", "body_n_n"),
             ("h4", "지침_목", "h4", "body_n_n"), ("h5", "지침_세목", "h5", "body_n_n"), ("h6", "지침_세세목", "h6", "body_n_n"),
             ("본문", "지침_본문", "body0", "body_n_n"), ("글머리표", "지침_글머리표", "bullet0_0", "body_n_n"),
             ("표", "지침_표", "cell", "table_n_n"), ("표캡션", "지침_표캡션", "caption_tbl", "caption_n_n"),
             ("그림", "지침_그림", "figure", "body_n_n"), ("그림캡션", "지침_그림캡션", "caption_fig", "caption_n_n")]
    m = re.search(r'<hh:styles itemCnt="(\d+)">', h)
    base = int(m.group(1))
    body_sid = base + 6
    sx = [f'<hh:style id="{base + k}" type="PARA" name="{nm}" engName="" paraPrIDRef="{ids["paraPr"][pp]}" '
          f'charPrIDRef="{ids["charPr"][cp]}" nextStyleIDRef="{body_sid}" langID="1042" lockForm="0"/>'
          for k, (_, nm, pp, cp) in enumerate(names)]
    h, base = append_items(h, "styles", "style", sx)
    for k, (key, nm, _, _) in enumerate(names):
        ids["style"][key] = base + k
    entries["Contents/header.xml"] = h.encode("utf-8")

    # 표지
    s0 = entries["Contents/section0.xml"].decode("utf-8")
    for old, new in COVER_REPL:
        s0 = replace_t(s0, old, new, "표지")
    entries["Contents/section0.xml"] = s0.encode("utf-8")

    # 본문 구역: 첫 문단(구역정의·쪽번호·머리말)만 남기고 본문 제거
    s1 = entries["Contents/section1.xml"].decode("utf-8")
    a, b = s1.find("<hp:header "), s1.find("</hp:header>")
    hd = s1[a:b]
    for old, new in HEADER_REPL:
        hd = replace_t(hd, old, new, "머리말")
    s1 = s1[:a] + hd + s1[b:]
    first_t = "<hp:t>1. 목적</hp:t>"
    idx = s1.find(first_t)
    if idx < 0 or "<hp:pageNum " not in s1[:idx]:
        raise SystemExit("기준양식 본문 첫 문단을 찾지 못했습니다.")
    end_p = s1.find("</hp:p>", idx) + len("</hp:p>")
    tail = s1[idx + len(first_t):end_p]
    tail = re.sub(r'<hp:run charPrIDRef="\d+"><hp:t/></hp:run>', "", tail)
    tail = re.sub(r"<hp:linesegarray>(?:(?!</hp:linesegarray>).)*</hp:linesegarray></hp:p>$", "</hp:p>", tail, flags=re.S)
    if not s1.endswith("</hs:sec>"):
        raise SystemExit("section1 끝을 찾지 못했습니다.")
    s1 = s1[:idx] + tail + "<!--본문--></hs:sec>"
    entries["Contents/section1.xml"] = s1.encode("utf-8")

    # 그림: 표지 로고(image1)·머리말 로고(image2)만 남김
    keep_imgs = {"BinData/image1.jpg", "BinData/image2.jpg"}
    for n in list(entries):
        if n.startswith("BinData/") and n not in keep_imgs:
            del entries[n]
    order = [n for n in order if n in entries]
    hpf = entries["Contents/content.hpf"].decode("utf-8")
    hpf = re.sub(r'<opf:item id="image(?:[3-9]|\d\d+)"[^>]*/>', "", hpf)
    hpf = re.sub(r"<opf:title>.*?</opf:title>", "<opf:title>{제목}</opf:title>", hpf, flags=re.S)
    for name, val in (("creator", "{작성자}"), ("subject", ""), ("description", ""), ("lastsaveby", "{작성자}"),
                      ("CreatedDate", "{수정일시}"), ("ModifiedDate", "{수정일시}"), ("date", ""), ("keyword", "")):
        hpf = re.sub(rf'<opf:meta name="{name}" content="text"(?: xml:space="preserve")?(?:/>|>.*?</opf:meta>)',
                     f'<opf:meta name="{name}" content="text">{val}</opf:meta>' if val else f'<opf:meta name="{name}" content="text"/>',
                     hpf, flags=re.S)
    entries["Contents/content.hpf"] = hpf.encode("utf-8")
    entries["Preview/PrvText.txt"] = "{제목}".encode("utf-8")
    entries["Preview/PrvImage.png"] = K.png_encode(1, 1, [b"\xff\xff\xff"])
    entries["settings.xml"] = re.sub(r'<ha:CaretPosition [^>]*/>', '<ha:CaretPosition listIDRef="0" paraIDRef="0" pos="0"/>',
                                     entries["settings.xml"].decode("utf-8")).encode("utf-8")

    out = K.TEMPLATE_PATH
    out.parent.mkdir(parents=True, exist_ok=True)
    K.write_hwpx(entries, order, out)
    K.IDS_PATH.write_text(__import__("json").dumps(ids, ensure_ascii=False, indent=1), encoding="utf-8")
    print("template:", out)
    print("ids:", K.IDS_PATH)
    print("새 글자모양", len(ids["charPr"]), "새 문단모양", len(ids["paraPr"]), "새 스타일", len(ids["style"]), "새 테두리", len(ids["borderFill"]))


if __name__ == "__main__":
    main()
