# -*- coding: utf-8 -*-
"""좌표 → 정확한 주소(카카오 로컬 API coord2address). 보내는 것은 좌표뿐이다.
결과는 설정/주소_좌표.csv 에 쌓아 두고, 이미 있는 좌표는 다시 묻지 않는다(인터넷 없는 PC 에서도 다시 만들 수 있음).
손으로 고치려면 그 CSV 의 지번주소·도로명주소 칸을 고친다. 전체 구조: 문서/부품설계도.md"""
from __future__ import annotations

import csv
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date

import common as C
import envfile

URL = "https://dapi.kakao.com/v2/local/geo/coord2address.json"
PATH = C.CFG_DIR / "주소_좌표.csv"
COLS = ["지점명", "위도", "경도", "지번주소", "도로명주소", "건물명", "조회일"]
WAIT = 0.1        # 요청 간격(초)


def _key(lat, lon):
    return f"{float(lat):.5f},{float(lon):.5f}"


def load() -> dict:
    if not PATH.exists():
        return {}
    return {_key(r["위도"], r["경도"]): r for r in C.read_csv(PATH) if r.get("위도") and r.get("경도")}


def save(cache: dict):
    with PATH.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLS, extrasaction="ignore")
        w.writeheader()
        w.writerows(sorted(cache.values(), key=lambda r: r.get("지점명", "")))


def lookup(lat, lon, key) -> dict:
    q = urllib.parse.urlencode({"x": f"{float(lon):.6f}", "y": f"{float(lat):.6f}"})
    r = urllib.request.Request(URL + "?" + q, headers={"Authorization": "KakaoAK " + key})
    with urllib.request.urlopen(r, timeout=15) as res:
        d = (json.loads(res.read().decode("utf-8")).get("documents") or [{}])[0]
    road = d.get("road_address") or {}
    return {"지번주소": (d.get("address") or {}).get("address_name", ""), "도로명주소": road.get("address_name", ""),
            "건물명": road.get("building_name", "")}


def apply(items: list, warn):
    """items(조사지점·측정소)에 ax(정확한 주소)·axAt(그 주소를 찾은 좌표)을 붙인다."""
    cache, key = load(), envfile.read("KAKAO_REST_KEY")
    new, fail = 0, ""
    for p in items:
        if p.get("lat") is None:
            continue
        k = _key(p["lat"], p["lon"])
        row = cache.get(k)
        if row is None and key and not fail:
            try:
                got = lookup(p["lat"], p["lon"], key)
                row = cache[k] = {"지점명": p["n"], "위도": f"{p['lat']:.5f}", "경도": f"{p['lon']:.5f}",
                                  "조회일": date.today().isoformat(), **got}
                new += 1
                time.sleep(WAIT)
            except (urllib.error.URLError, OSError, ValueError) as e:
                fail = str(e)[:120]          # 인터넷·키 문제면 한 번만 알리고 나머지는 묻지 않음
        if row and (row.get("지번주소") or row.get("도로명주소")):
            p["ax"] = {"j": row.get("지번주소", ""), "r": row.get("도로명주소", ""), "b": row.get("건물명", "")}
            p["axAt"] = [p["lat"], p["lon"]]
            # 측정망에 적힌 읍·면·동·리와 다르면 알려만 준다(고치지 않음)
            tok = [t for t in (p.get("addr") or "").split() if t[-1:] in "읍면동리" and len(t) > 1]
            if tok and not any(t in row.get("지번주소", "") + row.get("도로명주소", "") for t in tok):
                p["ax"]["x"] = 1        # 화면·출력에 노란 표시
                warn(f"주소 확인 필요: {p['n']} — 측정망 '{p['addr']}' / 좌표 위치 '{row.get('지번주소', '')}'")
    if new:
        save(cache)
    if fail:
        warn(f"좌표 → 주소 조회 실패(측정망 주소를 그대로 씀): {fail}")
    missing = [p["n"] for p in items if p.get("lat") is not None and "ax" not in p]
    if missing:
        warn("정확한 주소가 없는 지점(카카오 키·인터넷이 되는 PC에서 다시 만들기): " + ", ".join(sorted(set(missing))))
