# -*- coding: utf-8 -*-
"""바탕 도형: 중권역 경계(KRF 집수구역 합침), 소하천, 실폭하천 면, 시군 경계
전체 구조: 문서/부품설계도.md"""
from __future__ import annotations

import json
import math
import re
from collections import defaultdict
from datetime import date, datetime

import common as C
import scope as S
import flow as F
from build_base import *   # noqa: F401,F403  상수·warn·r5·rnd


# ───────────────────────── 도형 ─────────────────────────
def latlng_line(coords):
    return [[c[1], c[0]] for c in coords]


def seg_dist2(px, py, ax, ay, bx, by):
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
    return (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2


def build_mb_areas():
    """KRF 집수구역을 중권역별로 합친 경계. KRF 가 있는 중권역만."""
    by = defaultdict(list)
    for d in sorted((C.SRC / "KRF").iterdir()):
        if not (d.is_dir() and C.nfc(d.name).startswith("KRF")):
            continue
        f = C.find_suffix(d, "CATCHMENT.dbf")
        # 중권역 이름은 파일 이름 앞부분(한강잠실CATCHMENT → 한강잠실)에서 얻는다.
        # 한강잠실 파일의 MB_NM 값이 '한강서울' 로 들어 있어 속성 값을 쓰면 두 권역이 섞인다.
        mb = S._mb_norm(C.nfc(f.name)[:-len("CATCHMENT.dbf")])
        rows = C.read_dbf(f)
        for i, g in C.read_shp(C.find_suffix(d, "CATCHMENT.shp")):
            if not rows[i]:
                continue
            for poly in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
                by[mb].append(poly[0])
    out = []
    for mb, polys in by.items():
        rings = F.dissolve(polys)
        rings = [C.simp(r, TOL_CATCH, True) for r in rings]
        out.append({"mb": mb, "n": len(polys), "r": [latlng_line(r) for r in rings if len(r) >= 4]})
    return out


def build_sriver():
    out = []
    for d in sorted((C.SRC / "KRF").iterdir()):
        if not (d.is_dir() and C.nfc(d.name).startswith("SRiver")):
            continue
        for f in C.shp_features(d, "Reach", ["SRIV_NM"], TOL_SREACH):
            g = f["geometry"]
            lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
            out.append({"n": f["properties"].get("SRIV_NM", ""), "l": [latlng_line(l) for l in lines if l]})
    return out


def ring_area_m2(ring):
    if len(ring) < 4:
        return 0
    lat0 = ring[0][1]
    kx, ky = 111320 * math.cos(math.radians(lat0)), 110570
    return abs(sum((x1 * kx) * (y2 * ky) - (x2 * kx) * (y1 * ky)
                   for (x1, y1), (x2, y2) in zip(ring, ring[1:]))) / 2


def build_rivers():
    p = C.SRC / "하천면지도" / "실폭하천_조사권역.geojson"
    if not p.exists():
        warn("실폭하천 면지도 없음(1단계 실행 필요): 01_자료/하천면지도/실폭하천_조사권역.geojson")
        return [], None
    d = json.loads(p.read_text(encoding="utf-8"))
    out = []
    for ft in d["features"]:
        g = ft["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for poly in polys:
            if ring_area_m2(poly[0]) < MIN_RIVER_M2:
                continue
            rings = [C.simp(r, TOL_RIVER, True) for r in poly]
            rings = [r for r in rings if r and (len(r) >= 4)]
            if rings and rings[0]:
                out.append([[[round(y, 5), round(x, 5)] for x, y in r] for r in rings])
    area = None
    pa = C.SRC / "하천면지도" / "실폭하천_조사권역_범위.geojson"
    if pa.exists():
        area = json.loads(pa.read_text(encoding="utf-8"))
    return out, area


def build_sigungu():
    p = C.SRC / "시군경계" / "sigungu.geojson"
    if not p.exists():
        return []
    d = json.loads(p.read_text(encoding="utf-8"))
    out = []
    for f in d["features"]:
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        out.append({"n": f["properties"].get("name", ""), "r": [[latlng_line(rg) for rg in poly] for poly in polys]})
    return out
