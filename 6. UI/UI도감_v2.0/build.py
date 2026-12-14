"""UI 도감 빌드 스크립트: src/ 의 CSS·JS를 합쳐 HTML 파일 하나(UI도감.html)로 만든다.

사용법 (맥·윈도우 공통):
    python build.py
결과: 이 폴더의 UI도감.html  (더블클릭으로 실행, 외부 연결 없음)
"""
from pathlib import Path
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"
OUT = ROOT / unicodedata.normalize("NFC", "UI도감.html")

# 합치는 순서가 중요하다: core(엔진) → 분류별 데이터 → 실행
JS_ORDER = ["core.js", "data_fb.js", "data_in.js", "data_nav.js", "data_ds.js", "data_act.js", "data_vis.js"]
TITLE = "UI 패턴 비교 도감 v2.0"
SEARCH_META = ("비슷한 UI 패턴들을 같은 상황에 나란히 놓고 직접 눌러 보며 비교하는 도감. "
               "피드백·입력·탐색·데이터 표시·행동·시각 6개 분류의 비교 주제마다 동작하는 데모, 판단 기준, 흔한 실수, 메모 칸이 있다. "
               "UI 패턴 라이브러리, 디자인 패턴 사전, UX 참고서.")


def read(p: Path) -> str:
    return p.read_text(encoding="utf-8")


def main() -> int:
    css = read(SRC / "style.css")
    js = "\n".join(f"/* ---- {name} ---- */\n" + read(SRC / name) for name in JS_ORDER)
    html = f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{TITLE}</title>
<meta name="claude:search" content="{SEARCH_META}">
<style>
{css}
</style>
</head>
<body>
<div class="layout"><nav id="nav"></nav><main id="main"></main></div>
<script>
{js}
boot();
</script>
</body>
</html>
"""
    # 외부 링크 검사: http(s):// 로 시작하는 src/href 가 있으면 실패
    ext = re.findall(r'(?:src|href)\s*=\s*["\']\s*(?:https?:)?//', html)
    if ext:
        print("❌ 외부 링크가 있습니다:", ext[:5])
        return 1
    OUT.write_text(html, encoding="utf-8")
    print(f"✓ 생성: {OUT.name}  ({OUT.stat().st_size/1024:.0f} KB)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
