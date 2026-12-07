# -*- coding: utf-8 -*-
"""화면 조립: 소스/틀.html 에 vendor(Leaflet), css/*.css, js/*.js(파일 이름 순서), 자료(DATA)를 넣어 한 파일 HTML 을 만든다.
js 는 이름 앞 숫자 순서대로 이어 붙인다 → 새 기능은 번호를 골라 새 파일로 더하면 된다.
전체 구조: 문서/부품설계도.md"""
from __future__ import annotations

import json

import common as C
import envfile
from build_base import SRC_UI


def read_env_key():
    return envfile.read("VWORLD_KEY")


def _cat(folder, pattern):
    files = sorted((SRC_UI / folder).glob(pattern), key=lambda f: C.nfc(f.name))
    return "\n".join(f"/* ===== {folder}/{C.nfc(f.name)} ===== */\n" + f.read_text(encoding="utf-8") for f in files)


def assemble(data: dict) -> str:
    tpl = (SRC_UI / "틀.html").read_text(encoding="utf-8")
    parts = {
        "/*LEAFLET_CSS*/": (SRC_UI / "vendor" / "leaflet.css").read_text(encoding="utf-8"),
        "/*APP_CSS*/": _cat("css", "*.css"),
        "/*LEAFLET_JS*/": (SRC_UI / "vendor" / "leaflet.js").read_text(encoding="utf-8"),
        "/*APP_JS*/": "'use strict';\n" + _cat("js", "*.js"),
    }
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    for k, v in parts.items():
        tpl = tpl.replace(k, v.replace("</script", "<\\/script"))
    return tpl.replace("/*DATA*/null", js)
