"""폴더 안의 문서를 kordoc으로 한 번에 마크다운 변환.

VS Code에서 이 파일을 열고 실행(▷) → 폴더 경로 입력.
터미널: python kordoc_batch.py "폴더경로"
결과: 입력 폴더 안의 _md 폴더 (원본은 건드리지 않음)
"""
import shutil
import subprocess
import sys
import unicodedata
from pathlib import Path

EXTS = {".hwp", ".hwpx", ".pdf", ".docx", ".pptx", ".xls", ".xlsx"}
OUT_NAME = "_md"


def kordoc_command():
    exe = shutil.which("kordoc")
    if not exe:
        sys.exit("kordoc을 찾을 수 없습니다. 'npm install -g kordoc' 후 VS Code를 다시 켜세요.")
    if sys.platform == "win32":
        # .cmd를 거치면 파일명의 & 같은 문자가 깨지므로 node로 직접 실행
        cli = Path(exe).parent / "node_modules" / "kordoc" / "dist" / "cli.js"
        node = shutil.which("node")
        if node and cli.exists():
            return [node, str(cli)]
    return [exe]


def clean_path(text):
    """끌어다 놓을 때 붙는 따옴표, '& ', 역슬래시 이스케이프 제거."""
    text = text.strip()
    if text.startswith("& "):
        text = text[2:]
    text = text.strip().strip("\"'")
    if sys.platform != "win32" and not Path(text).expanduser().exists():
        import re
        text = re.sub(r"\\(.)", r"\1", text)
    path = Path(text).expanduser()
    if not path.exists():
        path = Path(unicodedata.normalize("NFC", str(path)))
    return path


def main():
    raw = sys.argv[1] if len(sys.argv) > 1 else input("변환할 폴더 경로: ")
    if not raw.strip():
        sys.exit("폴더 경로가 비어 있습니다.")
    src = clean_path(raw)
    if not src.is_dir():
        sys.exit(f"폴더가 아닙니다: {src}")

    cmd = kordoc_command()
    out = src / OUT_NAME
    files = sorted(
        p for p in src.rglob("*")
        if p.is_file()
        and p.suffix.lower() in EXTS
        and not p.name.startswith(("~$", "."))
        and OUT_NAME not in p.relative_to(src).parts
    )
    print(f"대상 {len(files)}개")

    done, skipped, failed = 0, 0, []
    for i, f in enumerate(files, 1):
        rel = f.relative_to(src)
        # 확장자를 남겨서 보고서.hwp 와 보고서.pdf 가 서로 덮어쓰지 않게 함
        name = unicodedata.normalize("NFC", f"{f.stem}_{f.suffix[1:].lower()}.md")
        target = out / unicodedata.normalize("NFC", str(rel.parent)) / name
        if target.exists():
            skipped += 1
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        print(f"[{i}/{len(files)}] {rel}")
        r = subprocess.run(
            cmd + [str(f), "-o", str(target), "--no-images", "--silent"],
            capture_output=True, text=True, encoding="utf-8", errors="replace",
        )
        if r.returncode == 0 and target.exists():
            done += 1
        else:
            lines = (r.stderr or r.stdout).strip().splitlines()
            failed.append(f"{rel}: {lines[-1] if lines else '원인 미상'}")

    print(f"\n성공 {done} / 건너뜀(이미 있음) {skipped} / 실패 {len(failed)}")
    for line in failed:
        print("  -", line)
    print("결과 폴더:", out)


if __name__ == "__main__":
    main()
