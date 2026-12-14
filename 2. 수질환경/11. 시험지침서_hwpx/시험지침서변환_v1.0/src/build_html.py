"""시험지침서변환.html 빌드: src/app.html 에 engine.js·app.js·app.css·양식·설정을 넣어 파일 하나로 만든다.

실행: python src/build_html.py
- 양식(template/template.hwpx)의 항목을 base64 로, ids.json·config.json 을 JSON 으로 넣는다.
- 외부 링크 0개(빌드 끝에 검사). 양식·설정을 바꾸면 이 스크립트를 다시 돌려야 HTML 에 반영된다.
"""
import base64
import json
import re
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent
TOOL = SRC.parent
sys.path.insert(0, str(TOOL / "python"))
import hwpxkit as K  # noqa: E402

OUT = TOOL / "시험지침서변환.html"


def bundle():
    entries, order = K.read_zip(K.TEMPLATE_PATH)
    return {"order": order, "files": {n: base64.b64encode(b).decode("ascii") for n, b in entries.items()},
            "ids": K.load_json(K.IDS_PATH), "config": K.load_json(K.CONFIG_PATH)}


def main():
    html = (SRC / "app.html").read_text(encoding="utf-8")
    data = json.dumps(bundle(), ensure_ascii=False).replace("</", "<\\/")
    parts = {
        "/*CSS*/": (SRC / "app.css").read_text(encoding="utf-8"),
        "/*DATA*/": "const BUNDLE = " + data + ";",
        "/*ENGINE*/": (SRC / "engine.js").read_text(encoding="utf-8"),
        "/*APP*/": (SRC / "app.js").read_text(encoding="utf-8"),
    }
    for k, v in parts.items():
        assert html.count(k) == 1, k
        html = html.replace(k, v.replace("</script", "<\\/script"))
    ext = re.findall(r'(?:src|href)\s*=\s*["\'](?:https?:)?//', html) + re.findall(r"@import|url\(\s*['\"]?https?:", html)
    if ext:
        raise SystemExit(f"외부 링크가 있습니다: {ext[:5]}")
    OUT.write_text(html, encoding="utf-8")
    print(f"만듦: {OUT} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
