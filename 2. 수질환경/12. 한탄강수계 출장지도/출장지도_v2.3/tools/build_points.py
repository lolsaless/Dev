# -*- coding: utf-8 -*-
"""조사지점(물환경·하천TMS)과 참고 자동측정소: 위치·측정값·하천 묶음, 위치 수정 파일 적용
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
import loc_edit


# ───────────────────────── 조사지점 ─────────────────────────
def load_wq_records(codes: set[str], years: int):
    p = C.SRC / "물환경측정망" / "측정자료_대상중권역.csv"
    recs = defaultdict(list)
    if not p.exists():
        warn("물환경 측정자료 없음(1단계 실행 필요): 01_자료/물환경측정망/측정자료_대상중권역.csv")
        return recs, {}, ""
    rows = C.read_csv(p)
    last = max((r.get("검사일") or f"{r['연도']}-{r['월']}-15") for r in rows)
    for r in rows:
        if r["지점코드"] in codes:
            d = r.get("검사일") or f"{r['연도']}-{r['월'].zfill(2)}-15"
            recs[r["지점코드"]].append([d] + [C.fnum(r.get(k)) for k in WQ_ITEMS])
    yearly, out = {}, {}
    y0 = int(last[:4]) - years + 1
    for code, rs in recs.items():
        rs.sort(key=lambda x: x[0])
        by = defaultdict(lambda: [[] for _ in WQ_ITEMS])
        for x in rs:
            for i, v in enumerate(x[1:]):
                if v is not None:
                    by[x[0][:4]][i].append(v)
        yearly[code] = {y: [rnd(sum(v) / len(v)) if v else None for v in vs] for y, vs in sorted(by.items())}
        out[code] = [x for x in rs if int(x[0][:4]) >= y0]
    return out, yearly, last


def monthly_tms_river():
    """하천 수질자동측정망 일자료 → 월평균"""
    p = C.SRC / "하천TMS" / "수질자동측정망_data.csv"
    if not p.exists():
        warn("하천 TMS 자료 없음: 01_자료/하천TMS/수질자동측정망_data.csv")
        return {}
    acc = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for r in C.read_csv(p):
        ym = r["날짜"][:7]
        for k in TMS_ITEMS:
            v = C.fnum(r.get(k))
            if v is not None:
                acc[r["측정소"]][ym][k].append(v)
    out = {}
    for st, mm in acc.items():
        months = sorted(mm)
        out[st] = {"m": months, **{TMS_ITEMS[k]: [rnd(sum(mm[m][k]) / len(mm[m][k])) if mm[m][k] else None for m in months]
                                   for k in TMS_ITEMS},
                   "first": min(mm), "last": max(mm), "n": sum(len(mm[m]["TOC"] or mm[m]["pH"]) for m in months)}
    return out


def build_points(cfg, loc):
    wq = {r["지점명"]: r for r in C.read_csv(C.SRC / "물환경측정망" / "지점목록.csv")}
    wq_code = {r["지점코드"]: r for r in wq.values()}
    tms_loc = {r["지점"]: r for r in C.read_csv(C.SRC / "하천TMS" / "수질자동측정망_location_result.csv")}
    conf = C.load_points_config()
    codes = set()
    for r in conf:
        if r["구분"] == "물환경":
            w = wq_code.get(r.get("지점코드")) or wq.get(r["지점명"])
            if w:
                codes.add(w["지점코드"])
    recs, yearly, wq_last = load_wq_records(codes, int(cfg.get("물환경_표시_연도수", 3)))
    tmsm = monthly_tms_river()
    mbs = cfg["_mb"]
    points = []
    for i, r in enumerate(conf, 1):
        mb = S._mb_norm(r["중권역"])
        if mb not in mbs:
            warn(f"조사지점.csv {i}행 '{r['지점명']}': 중권역 '{r['중권역']}' 이 설정.json 에 없음 → 회색으로 표시")
        stream = C.nfc((r.get("하천") or "").strip())
        tab = next((g["이름"] for g in cfg.get("하천_묶음", []) if "이름" in g and stream in g.get("하천", [])), "")
        if not tab:
            warn(f"조사지점.csv {i}행 '{r['지점명']}': 하천 '{stream}' 이 설정.json 하천_묶음에 없음 → '기타' 탭")
            tab = "기타"
        p = {"id": f"P{i}", "n": r["지점명"], "kind": r["구분"], "sys": r.get("수계") or (mbs.get(mb) or {}).get("수계", ""),
             "mb": mb, "stream": stream, "tab": tab, "note": r.get("비고", ""), "check": "확인 필요" in (r.get("비고") or "")}
        if r["구분"] == "물환경":
            w = wq_code.get(r.get("지점코드")) or wq.get(r["지점명"])
            if not w:
                warn(f"조사지점 '{r['지점명']}': 물환경 측정망 지점목록에 없음 → 지도에 위치 없음(목록에만 표시)")
                p.update(lat=None, lon=None, check=True)
                points.append(p)
                continue
            p.update(code=w["지점코드"], org=w.get("조사기관", ""), addr=w.get("주소", ""), cat=w.get("구분", ""),
                     mbOff=S._mb_norm(w.get("중권역")), lat=r5(C.fnum(w["위도"])), lon=r5(C.fnum(w["경도"])),
                     rec=recs.get(w["지점코드"], []), yr=yearly.get(w["지점코드"], {}))
            if not p["rec"]:
                warn(f"조사지점 '{r['지점명']}'({w['지점코드']}): 최근 측정값 없음")
        elif r["구분"] == "추가지점":
            # 측정망에 없는, 사람이 더한 지점(화면 '위치·이름 → 새 지점'). 위치는 설정/지점_위치수정.csv 에서 받는다
            p.update(code="", org="", addr=(r.get("주소") or "").strip(), lat=None, lon=None)
        else:
            t = tms_loc.get(r["지점명"])
            if not t:
                warn(f"조사지점 '{r['지점명']}': 수질자동측정소 위치 자료에 없음")
                p.update(lat=None, lon=None, check=True)
                points.append(p)
                continue
            lat, lon = C.fnum(t["위도"]), C.fnum(t["경도"])
            p.update(code="", org="수질자동측정망", addr=t.get("위치(도로명)", ""), jibun=t.get("위치(지번)", ""),
                     mbOff=loc.spatial(lat, lon)[0], lat=r5(lat), lon=r5(lon), tm=tmsm.get(r["지점명"]))
            if not p["tm"]:
                warn(f"하천 TMS '{r['지점명']}': 측정 자료 없음")
        points.append(p)
    for p, r in zip(points, conf):
        if (r.get("주소") or "").strip():
            p["addr"] = r["주소"].strip()          # 조사지점.csv 의 주소 열이 있으면 그 값을 씀
    apply_loc_edits(points)
    for p in points:
        if p["kind"] == "추가지점" and p.get("lat") is None:
            warn(f"추가지점 '{p['n']}': 지점_위치수정.csv 에 좌표가 없음 → 지도에 위치 없음")
            p["check"] = True
    return points, tmsm, wq_last


def apply_loc_edits(points):
    """설정/지점_위치수정.csv 의 이름·위치를 덮어쓴다. 원래 값은 n0·latO·lonO 에 남긴다(화면에서 비교·되돌리기용)."""
    edits = loc_edit.load()
    used = set()
    for p in points:
        p["n0"] = p["n"]
        e = edits.get((C.nfc(p["n"]), C.nfc(p["kind"])))
        if not e:
            continue
        used.add((C.nfc(p["n"]), C.nfc(p["kind"])))
        la, lo = C.fnum(e.get("위도")), C.fnum(e.get("경도"))
        new = C.nfc((e.get("새 지점명") or "").strip())
        if la is not None and lo is not None:
            p["latO"], p["lonO"] = p.get("lat"), p.get("lon")
            p["lat"], p["lon"] = r5(la), r5(lo)
        if new and new != p["n"]:
            p["n"] = new
        p["fileEdit"] = {"at": e.get("수정일", ""), "memo": e.get("메모", "")}
        warn(f"위치 수정 적용: '{p['n0']}'" + (f" → 이름 '{p['n']}'" if p['n'] != p['n0'] else "")
             + (f" → 위치 {p['lat']}, {p['lon']}" if "latO" in p else "") + " (설정/지점_위치수정.csv)")
    for k in edits:
        if k not in used:
            warn(f"지점_위치수정.csv: '{k[0]}'({k[1]}) 이 조사지점.csv 에 없음 → 적용 안 함")


def build_tms_layer(cfg, loc, tmsm):
    want = set(cfg["_mb"])
    out = []
    for t in C.read_csv(C.SRC / "하천TMS" / "수질자동측정망_location_result.csv"):
        lat, lon = C.fnum(t["위도"]), C.fnum(t["경도"])
        if not (lat and lon):
            continue
        mb, how, chk = loc.spatial(lat, lon)
        if mb not in want:
            continue
        out.append({"n": t["지점"], "mb": mb, "how": how, "check": chk, "lat": r5(lat), "lon": r5(lon),
                    "addr": t.get("위치(도로명)", ""), "jibun": t.get("위치(지번)", ""), "tm": tmsm.get(t["지점"])})
    return out
