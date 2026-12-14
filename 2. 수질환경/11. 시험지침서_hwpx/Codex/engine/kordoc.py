"""Local kordoc command adapter."""
import os
from pathlib import Path
import shutil
import subprocess


class ConversionError(ValueError):
    pass


def command():
    executable = os.environ.get("KORDOC_BIN") or shutil.which("kordoc")
    if not executable:
        raise ConversionError("kordoc을 찾을 수 없습니다. README의 설치 방법을 확인하세요.")
    path = Path(executable)
    if path.suffix.lower() == ".cmd":
        cli = path.parent / "node_modules" / "kordoc" / "dist" / "cli.js"
        node = shutil.which("node")
        if node and cli.is_file():
            return [node, str(cli)]
        raise ConversionError("Windows에서 node와 npm 전역 설치 경로를 확인하세요.")
    return [executable]


def run(*arguments):
    try:
        result = subprocess.run(command() + [str(arg) for arg in arguments],
                                capture_output=True, encoding="utf-8",
                                errors="replace", timeout=120)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise ConversionError(f"변환 도구를 실행할 수 없습니다. {exc}") from exc
    if result.returncode:
        raise ConversionError((result.stderr or result.stdout).strip()[-1800:]
                              or "변환 도구가 오류를 반환했습니다.")
    return result.stdout.strip()
