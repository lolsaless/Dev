"""HTML 엔진(src/engine.js, node 로 실행)과 Python 엔진(python/hwpxkit.py)이 같은 결과를 내는지 대조한다.

실행: python tests/test_parity.py [MD파일 또는 폴더 ...]
- 기본 대상: tests/호환성시험/*.md 와 원본폴더/_정규md 의 모든 md(보관 제외)
- 비교: section0.xml(표지), section1.xml(본문), content.hpf, PrvText.txt, 항목 순서, 경고 목록
- node 가 없으면 '미검증'으로 끝낸다.
"""
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "python"))
sys.path.insert(0, str(HERE.parent / "src"))
import hwpxkit as K  # noqa: E402
import build_html  # noqa: E402

NAMES = ["Contents/section0.xml", "Contents/section1.xml", "Contents/content.hpf", "Preview/PrvText.txt"]


def collect(args):
    if args:
        out = []
        for a in map(Path, args):
            out += sorted(a.rglob("*.md")) if a.is_dir() else [a]
        return out
    out = sorted((HERE / "호환성시험").glob("*.md"))
    root = K.TOOL_DIR.parent / "_정규md"
    if root.is_dir():
        out += [m for m in sorted(root.rglob("*.md")) if "보관" not in m.relative_to(root).parts]
    return out


def main():
    node = shutil.which("node")
    if not node:
        print("미검증: node 가 없어 대조하지 못했습니다.")
        return 2
    mds = collect(sys.argv[1:])
    cfg = K.load_json(K.CONFIG_PATH)
    ids = K.load_json(K.IDS_PATH)
    entries, order = K.read_zip(K.TEMPLATE_PATH)
    with tempfile.TemporaryDirectory() as td:
        tpl = Path(td) / "tpl.json"
        tpl.write_text(json.dumps(build_html.bundle()), encoding="utf-8")
        res = subprocess.run([node, str(HERE / "parity_node.js"), str(tpl)] + [str(m) for m in mds],
                             capture_output=True, check=True)
    js = json.loads(res.stdout.decode("utf-8"))
    bad = 0
    for md in mds:
        text = md.read_text(encoding="utf-8")
        _, blocks = K.parse_md(text)
        images = {s: (md.parent / s).read_bytes() for s in K.image_sources(blocks) if (md.parent / s).is_file()}
        e2, o2, _, warn = K.build_entries(text, images, entries, order, ids, cfg, "2026-01-01T00:00:00Z")
        j = js[str(md)]
        diffs = [n for n in NAMES if e2[n].decode("utf-8") != j[n]]
        if o2 != j["order"]:
            diffs.append("항목 순서")
        if warn != j["warn"]:
            diffs.append("경고")
        name = md.name
        if diffs:
            bad += 1
            print(f"[다름] {name}: {', '.join(diffs)}")
            for n in diffs:
                if n in NAMES:
                    a, b = e2[n].decode("utf-8"), j[n]
                    k = next((i for i in range(min(len(a), len(b))) if a[i] != b[i]), min(len(a), len(b)))
                    print(f"    {n} {k}번째 글자부터: PY={a[k - 60:k + 60]!r}\n{'':8}JS={b[k - 60:k + 60]!r}")
        else:
            print(f"[같음] {name} (본문 {len(j['Contents/section1.xml'])}자)")
    print(f"요약: {len(mds)}개 중 같음 {len(mds) - bad}, 다름 {bad}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
