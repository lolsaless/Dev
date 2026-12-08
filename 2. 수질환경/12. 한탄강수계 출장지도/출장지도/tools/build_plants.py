# -*- coding: utf-8 -*-
"""하수·폐수 처리시설(TMS): 위치·중권역·기간별 방류량과 농도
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


# ───────────────────────── 처리시설 TMS ─────────────────────────
def plant_loads(names: set[str]):
    """일자료 → (월별, 기간별) 평균. 방류구가 여럿이면 같은 날 부하를 더하고 농도는 유량가중."""
    p = C.SRC / "처리시설" / "하수폐수측정망_data.csv"
    day = defaultdict(lambda: defaultdict(lambda: {"Q": 0.0, **{k: 0.0 for k in LOAD_ITEMS}, "ok": False}))
    for r in C.read_csv(p):
        s = r["사업장명"]
        if s not in names:
            continue
        d = r.get("날짜") or f"{r['연도']}-{r['일자'][:2]}-{r['일자'][3:5]}"   # 일자 = '01월31일'
        x = day[s][d]
        q = None
        for k in ("TOC", "TN", "SS", "TP"):
            c, ld = C.fnum(r.get(f"{k}_측정값")), C.fnum(r.get(f"{k}_배출량"))
            if c and c > 0 and ld is not None and ld > 0:
                q = ld / c * 1000.0      # kg/일 ÷ mg/L × 1000 = m³/일
                break
        for k in LOAD_ITEMS:
            v = C.fnum(r.get(f"{k}_배출량"))
            if v is not None:
                x[k] += v
        if q is not None:
            x["Q"] += q
            x["ok"] = True
    return day


def summarize(days: dict, sel):
    keys = [d for d in days if sel(d) and days[d]["ok"]]
    if not keys:
        return None
    n = len(keys)
    out = {"n": n, "Q": sum(days[d]["Q"] for d in keys) / n}
    for k in LOAD_ITEMS:
        out[k] = sum(days[d][k] for d in keys) / n
        out["c" + k] = out[k] / out["Q"] * 1000 if out["Q"] > 0 else None
    return out


def build_plants(cfg, loc):
    want = set(cfg["_mb"])
    locs = C.read_csv(C.SRC / "처리시설" / "하수폐수측정망_location.csv")
    fixed = {r["name"]: r for r in C.read_csv(C.SRC / "처리시설" / "위치확정.csv") if r.get("kind") == "TMS"}
    fac = {r["site"]: r for r in C.read_csv(C.SRC / "처리시설" / "하수폐수측정망_location_facility.csv")}
    link = {r["site"]: r for r in C.read_csv(C.SRC / "처리시설" / "site_link_coords.csv")}
    addr_old = {}
    pa = C.SRC / "처리시설" / "TMS_부착사업소_위경도.csv"
    if pa.exists():
        addr_old = {r["사업소"]: r for r in C.read_csv(pa)}
    codes = {}
    for r in C.read_csv(C.SRC / "처리시설" / "site_list_2024Q1.csv"):
        if not r["site_name"].startswith("[폐쇄]"):
            codes[r["site_name"]] = r["value"]
    rows = []
    for r in locs:
        s = r["사업소"]
        lat, lon, how_xy = C.fnum(r["위도"]), C.fnum(r["경도"]), "하수폐수측정망_location.csv(주소 변환)"
        f = fixed.get(s)
        if f:
            if C.fnum(f.get("lat")) and C.fnum(f.get("lon")):
                lat, lon, how_xy = C.fnum(f["lat"]), C.fnum(f["lon"]), "위치확정.csv(지도에서 옮긴 좌표)"
            elif C.fnum(f.get("lat_src")):
                how_xy = "위치확정.csv(확정)"
        if not (lat and lon):
            warn(f"처리시설 좌표 없음: {s}")
            continue
        mb, how, chk = loc.midbasin(lat, lon, s)
        if mb not in want:
            continue
        fa, li = fac.get(s, {}), link.get(s, {})
        addr = r.get("주소", "")
        if not addr.startswith(("경기", "서울", "인천", "강원")):
            a = addr_old.get(s, {}).get("주소", "")
            addr = a if a.startswith("경기") else ""
        rows.append({"n": s, "t": PLANT_TYPE.get(li.get("type"), "기타"), "sg": fa.get("sigun") or li.get("sigun", ""),
                     "cap": C.fnum(fa.get("capacity_m3d") or li.get("capacity_m3d")), "proc": fa.get("process", ""),
                     "start": fa.get("start_date", ""), "pop": C.fnum(fa.get("service_pop")), "code": codes.get(s, ""),
                     "addr": addr, "lat": r5(lat), "lon": r5(lon), "xy": how_xy, "mb": mb, "how": how, "check": chk})
        if chk:
            warn(f"처리시설 중권역 확인 필요: {s} → {mb} ({how})")
        if s not in codes:
            warn(f"처리시설 TMS 코드 못 찾음(site_list_2024Q1.csv): {s}")
    days = plant_loads({p["n"] for p in rows})
    last_date = max((d for s in days.values() for d in s), default=date.today().isoformat())
    ld = date.fromisoformat(last_date)
    y1 = date(ld.year - 1, ld.month, 1).isoformat()
    years = sorted({d[:4] for s in days.values() for d in s})
    periods = {"최근 12개월": lambda d: d >= y1, "전체 기간": lambda d: True}
    for y in years:
        periods[f"{y}년"] = (lambda yy: (lambda d: d.startswith(yy)))(y)
    for p in rows:
        dd = days.get(p["n"], {})
        if not dd:
            warn(f"처리시설 TMS 측정 자료 없음: {p['n']}")
        p["L"] = {}
        for name, sel in periods.items():
            sm = summarize(dd, sel)
            if sm:
                p["L"][name] = [rnd(sm["Q"], 0)] + [rnd(sm[k], 2) for k in LOAD_ITEMS] + \
                               [rnd(sm["c" + k], 3) for k in LOAD_ITEMS] + [sm["n"]]
        months = sorted({d[:7] for d in dd})
        p["m"] = {"m": months}
        for k in ["Q"] + LOAD_ITEMS:
            vals = []
            for m in months:
                sm = summarize(dd, lambda d, mm=m: d.startswith(mm))
                vals.append(rnd(sm[k] if k == "Q" else sm["c" + k], 3) if sm else None)
            p["m"][k] = vals
        p["last"] = max(dd) if dd else ""
    return rows, list(periods), y1, last_date
