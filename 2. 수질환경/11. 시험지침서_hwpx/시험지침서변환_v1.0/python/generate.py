"""정규 MD → hwpx 일괄 생성기.

실행: python python/generate.py [MD파일 또는 폴더 ...] [--출력 폴더]
- 기본 입력: 원본폴더/_정규md, 기본 출력: 원본폴더/_출력hwpx (하위 폴더 구조 유지)
- 출력 파일명: config.json 의 출력파일명형식 (번호_항목명_v개정번호_YYYY-MM-DD.hwpx)
- 같은 이름이 있으면 덮어쓰지 않고 출력폴더/보관/<시각>/ 로 옮긴 뒤 새로 쓴다.
- 한 문서가 실패해도 나머지는 계속한다. 결과 요약: 출력폴더/결과_YYYY-MM-DD.xlsx
"""
import datetime as dt
import shutil
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import hwpxkit as K  # noqa: E402
import xlsxmini  # noqa: E402


def generate_one(md_path, out_dir, cfg, ids, template, today, stamp):
    text = md_path.read_text(encoding="utf-8")
    meta, blocks = K.parse_md(text)
    if str(meta.get("생성대상", "")).strip() == "아니오":
        return {"결과": "건너뜀(생성대상 아님)", "출력": "", "경고": ""}
    images = {}
    for src in K.image_sources(blocks):
        p = (md_path.parent / src)
        if p.is_file():
            images[src] = p.read_bytes()
    now = dt.datetime.now().strftime("%Y-%m-%dT%H:%M:%SZ")
    data, meta, warns = K.build_hwpx(text, images, template, ids, cfg, now)
    name = K.output_name(meta, cfg, today, K.nfc(md_path.stem))
    out_dir.mkdir(parents=True, exist_ok=True)
    target = out_dir / name
    if target.exists():
        bak = out_dir / cfg["보관폴더이름"] / stamp
        bak.mkdir(parents=True, exist_ok=True)
        shutil.move(str(target), str(bak / name))
    target.write_bytes(data)
    issues = meta.get("확인필요", [])
    n_check = len(warns) + (len(issues) if isinstance(issues, list) else 0) + text.count("<!-- 확인 필요")
    return {"결과": "확인 필요" if n_check else "완료", "출력": str(target), "경고": " / ".join(warns), "확인필요수": str(n_check),
            "문서번호": meta.get("문서번호", ""), "항목명": meta.get("항목명", "")}


def main():
    argv = sys.argv[1:]
    out_root = None
    if "--출력" in argv:
        i = argv.index("--출력")
        out_root = Path(argv[i + 1])
        argv = argv[:i] + argv[i + 2:]
    src_root = K.TOOL_DIR.parent
    inputs = [Path(a) for a in argv] or [src_root / "_정규md"]
    out_root = out_root or src_root / "_출력hwpx"
    cfg = K.load_json(K.CONFIG_PATH)
    ids = K.load_json(K.IDS_PATH)
    template = K.TEMPLATE_PATH.read_bytes()
    today = dt.date.today().isoformat()
    stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
    mds = []
    for p in inputs:
        if p.is_dir():
            base = p
            mds += [(m, base) for m in sorted(p.rglob("*.md")) if "보관" not in m.relative_to(base).parts]
        elif p.suffix.lower() == ".md":
            mds.append((p, p.parent))
    rows = []
    for md, base in mds:
        rel = md.relative_to(base)
        # _정규md/<하위>/<문서>/<문서>.md → 출력/<하위>/
        sub = rel.parent.parent if len(rel.parts) >= 2 else Path()
        try:
            r = generate_one(md, out_root / sub, cfg, ids, template, today, stamp)
        except Exception as ex:
            r = {"결과": f"실패: {ex!r}", "출력": "", "경고": ""}
        r["md"] = K.nfc(str(rel))
        rows.append(r)
        print(f"[{r['결과']}] {rel}" + (f" → {Path(r['출력']).name}" if r.get("출력") else ""))
    cols = ["md", "결과", "문서번호", "항목명", "출력", "확인필요수", "경고"]
    out_root.mkdir(parents=True, exist_ok=True)
    x = xlsxmini.write(out_root / f"결과_{today}.xlsx", cols, [[r.get(c, "") for c in cols] for r in rows])
    print("요약:", x)


if __name__ == "__main__":
    main()
