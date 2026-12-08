# -*- coding: utf-8 -*-
""".env (API 키 파일) 읽기·쓰기. 키는 이 파일에만 두고 HTML·깃에는 넣지 않는다(.gitignore 에 .env).

이름        쓰는 곳
KAKAO_REST_KEY  tools/서버.py → 카카오 도로 경로
VWORLD_KEY      2_지도만들기.py --embed-key (선택) / 브라우저는 화면의 [API 키]에서 따로 저장
"""
from __future__ import annotations

from pathlib import Path

APP = Path(__file__).resolve().parents[1]
ENV = APP / ".env"
NAMES = ("KAKAO_REST_KEY", "VWORLD_KEY")


def read(name: str) -> str:
    for p in (ENV, APP.parent / ".env"):
        if p.exists():
            for line in p.read_text(encoding="utf-8-sig").splitlines():
                k, _, v = line.partition("=")
                if k.strip() == name:
                    return v.strip().strip('"').strip("'")
    return ""


def write(name: str, value: str) -> None:
    """name 줄만 바꾸고 다른 줄은 그대로 둔다. 없으면 끝에 더한다."""
    if name not in NAMES:
        raise ValueError("모르는 키 이름: " + name)
    value = value.strip()
    if any(c in value for c in "\r\n="):
        raise ValueError("키에 줄바꿈이나 = 가 들어 있습니다.")
    lines = ENV.read_text(encoding="utf-8-sig").splitlines() if ENV.exists() else []
    done = False
    for i, line in enumerate(lines):
        if line.partition("=")[0].strip() == name:
            lines[i] = f"{name}={value}"
            done = True
    if not done:
        lines.append(f"{name}={value}")
    ENV.write_text("\n".join(lines) + "\n", encoding="utf-8")


def mask(v: str) -> str:
    return "" if not v else (v[:4] + "…" + v[-4:] if len(v) > 10 else "…")
