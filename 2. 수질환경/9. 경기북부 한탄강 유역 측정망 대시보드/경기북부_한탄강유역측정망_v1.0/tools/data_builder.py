# -*- coding: utf-8 -*-
"""
data_builder.py — 연구사업 원자료(data_연구원·data_tms·data_weather)를 읽어 대시보드용 자료(D)를 만든다.

  · 원자료는 읽기만 한다(고치지 않음). 연구 범위(시군·측정망·처리장·유량 관측소·정제 기준)는
    연구사업/analysis_hantan_river/config.py 와 00_설정/site_basin.csv 를 그대로 따른다(분석과 같은 범위).
    두 파일을 못 찾으면 아래 '예비 설정'으로 동작하고 빌드 경고에 적는다.
  · 확실하지 않은 값은 지우지 않고 표시(flag)만 남긴다. 범위 밖 값만 그래프에서 뺀다(개수는 '자료 현황'에 보임).

혼자 실행(점검용):  python tools/data_builder.py [--src 연구사업폴더]
"""
import argparse
import importlib.util
import json
import math
import re
import sys
import unicodedata
from datetime import date, datetime
from pathlib import Path

import numpy as np
import pandas as pd

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 바뀔 수 있는 값(여기만 고친다)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
RESEARCH_NAME = "연구사업"                 # 원자료 폴더 이름(프로그램 폴더 위쪽에서 자동으로 찾음)
ANALYSIS_NAME = "analysis_hantan_river"    # 연구 범위 설정을 가져올 분석 폴더
NEAR_KM = 3.0                              # 자동측정소 ↔ 연구원 채수 지점 '가까운 지점' 거리(b10 과 같은 3 km)
# 자동측정소가 있는 하천(연구원 지점의 '하천' 이 같아야 가까운 지점으로 봄 — 지류 지점이 본류 측정소에 붙지 않게)
AUTO_RIVER = {"포천": "포천천", "한탄강": "한탄강", "신천": "신천", "미산": "임진강"}
ORDER_FILE = "종단순서.csv"                 # 설정/ 아래. 하천별 상류→하류 순서(없으면 지점코드 순서로 새로 만듦)

# 연구원 월 채수 항목
LAB_ITEMS = [("TOC", "TOC", "mg/L", 2), ("BOD", "BOD", "mg/L", 1), ("COD", "COD", "mg/L", 1),
             ("SS", "SS", "mg/L", 1), ("TN", "T-N", "mg/L", 3), ("TP", "T-P", "mg/L", 4), ("색도", "색도", "도", 0)]
# 수질자동측정망(일평균) 항목: (원자료 열, 키, 이름, 단위, 소수 자리)
AUTO_ITEMS = [("TOC", "TOC", "TOC", "mg/L", 2), ("총질소", "TN", "T-N", "mg/L", 3), ("총인", "TP", "T-P", "mg/L", 4),
              ("탁도", "TURB", "탁도", "NTU", 1), ("EC", "EC", "전기전도도", "µS/cm", 0), ("DO", "DO", "DO", "mg/L", 2),
              ("WT", "WT", "수온", "℃", 1), ("pH", "pH", "pH", "-", 2), ("클로로필-a", "CHLA", "클로로필-a", "mg/m³", 1)]
# 방류수 TMS 항목
TMS_ITEMS = [("TOC", "TOC", "mg/L", 2), ("SS", "SS", "mg/L", 1), ("TN", "T-N", "mg/L", 3), ("TP", "T-P", "mg/L", 3)]

# 하천 생활환경기준(환경정책기본법 시행령 별표1) Ⅰa·Ⅰb·Ⅱ·Ⅲ·Ⅳ·Ⅴ 상한. 없음(None)=그 등급 기준 없음
GRADE_NAMES = ["Ⅰa", "Ⅰb", "Ⅱ", "Ⅲ", "Ⅳ", "Ⅴ"]
GRADES = {"BOD": [1, 2, 3, 5, 8, 10], "TOC": [2, 3, 4, 5, 6, 8], "COD": [2, 4, 5, 7, 9, 11],
          "SS": [25, 25, 25, 25, 100, None], "TP": [0.02, 0.04, 0.1, 0.2, 0.3, 0.5],
          "DO": [7.5, 5.0, 5.0, 5.0, 2.0, 2.0]}   # DO 는 '이상' 기준

# 예비 설정(분석 config.py 를 못 읽을 때만 씀) — 2026-11-27 config.py 와 같은 값
FALLBACK = {
    "SIGUN": ["양주시", "동두천시", "포천시", "연천군"],
    "RIVER_STATIONS": ["포천", "한탄강", "신천", "미산"],
    "START": "2024-01-01", "END": "2026-09-30",
    "BBOX": dict(lat=(37.80, 38.32), lon=(126.85, 127.48)),
    "STATION_DOWN": {"포천": "한탄강", "한탄강": "미산", "신천": "미산"},
    "RIVER_FLOW_OBS": {"신천": ["1022670"], "포천": ["1022648"], "한탄강": ["1022680", "-1022670"],
                       "미산": ["1021680", "1022680", "1022662"]},
    "RIVER_RANGE": {"WT": (-1, 40), "pH": (0, 14), "EC": (0, 5000), "DO": (0, 25), "TURB": (0, 5000),
                    "TOC": (0, 100), "TN": (0, 50), "TP": (0, 10), "CHLA": (0, 2000)},
    "EFF_CAP": {"TOC": 200, "SS": 300, "TN": 200, "TP": 50},
    "EXCLUDE_SITES": {"대원(포천)": "2026년 폐쇄 사업장"},
}


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 도우미
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def nfc(s):
    return unicodedata.normalize("NFC", str(s))


def find(folder, name, must=True):
    """맥(NFD)·윈도우(NFC) 한글 이름 차이와 상관없이 찾는다."""
    folder = Path(folder)
    p = folder / name
    if p.exists():
        return p
    if folder.exists():
        for q in folder.iterdir():
            if nfc(q.name) == nfc(name):
                return q
    if must:
        raise FileNotFoundError(f"'{folder}' 안에 '{name}' 이(가) 없습니다.")
    return None


def locate_research(start, override=None):
    """--src 로 준 폴더, 아니면 프로그램 폴더에서 위로 올라가며 '연구사업' 폴더를 찾는다."""
    if override:
        p = Path(override).expanduser().resolve()
        if not p.exists():
            raise FileNotFoundError(f"--src 폴더가 없습니다: {p}")
        return p
    for up in [Path(start).resolve(), *Path(start).resolve().parents]:
        q = find(up, RESEARCH_NAME, must=False)
        if q and q.is_dir():
            return q
    raise FileNotFoundError(f"'{RESEARCH_NAME}' 폴더를 찾지 못했습니다. --src 로 위치를 알려 주세요.")


def read_csv(path, **kw):
    return pd.read_csv(path, encoding="utf-8-sig", **kw)


def hav_km(a1, o1, a2, o2):
    r = 6371.0
    p1, p2 = math.radians(a1), math.radians(a2)
    dp, dl = p2 - p1, math.radians(o2 - o1)
    h = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(h))


def arr(a, nd):
    """숫자 배열 → JSON 목록(NaN=None, 소수 nd 자리)."""
    out = []
    for x in np.asarray(a, dtype=float):
        if not np.isfinite(x):
            out.append(None)
        else:
            v = round(float(x), nd)
            out.append(int(v) if nd == 0 or v == int(v) else v)
    return out


def fnum(x):
    try:
        v = float(x)
        return v if np.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def load_config(research, warns):
    cfg = dict(FALLBACK)
    ana = find(research, ANALYSIS_NAME, must=False)
    src = "예비 설정(data_builder.py FALLBACK)"
    if ana:
        cp = ana / "config.py"
        if cp.exists():
            try:
                spec = importlib.util.spec_from_file_location("hantan_config", cp)
                mod = importlib.util.module_from_spec(spec)
                spec.loader.exec_module(mod)
                for k in FALLBACK:
                    if hasattr(mod, k):
                        cfg[k] = getattr(mod, k)
                src = f"{ANALYSIS_NAME}/config.py"
            except Exception as e:  # noqa: BLE001
                warns.append(f"분석 설정(config.py)을 읽지 못해 예비 설정을 씀: {e}")
    else:
        warns.append(f"분석 폴더({ANALYSIS_NAME})가 없어 예비 설정을 씀")
    cfg["_src"] = src
    cfg["_ana"] = ana
    return cfg


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 1. 연구원 월 1회 채수
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def code_num(c):
    m = re.search(r"(\d+)", str(c))
    return int(m.group(1)) if m else 9999


def build_lab(research, set_dir, autos, warns, qc):
    d = find(research, "data_연구원")
    raw = read_csv(find(d, "연구원_하천수질.csv"), dtype=str)
    pts = read_csv(find(d, "연구원_지점.csv"), dtype=str)
    raw["지점명"] = raw["지점명"].map(nfc)
    pts["지점명"] = pts["지점명"].map(nfc)
    months = sorted(raw["시트연월"].dropna().unique())
    m0, m1 = months[0], months[-1]
    allm = pd.period_range(m0, m1, freq="M").astype(str).tolist()
    midx = {m: i for i, m in enumerate(allm)}

    # 지점 목록: 실제 채수된 지점만(좌표 목록에만 있고 채수 0회인 곳은 뺌)
    pinfo = {r["지점명"]: r for _, r in pts.iterrows()}
    used = raw.groupby("지점명").agg(하천=("하천", "first"), 코드=("지점코드", "first"), 주소=("주소", "first")).reset_index()
    plist = []
    for _, u in used.iterrows():
        n = u["지점명"]
        p = pinfo.get(n)
        lat = fnum(p["lat"]) if p is not None else None
        lon = fnum(p["lon"]) if p is not None else None
        code = (p["지점코드"] if p is not None else None) or u["코드"]
        code = code if isinstance(code, str) else ""
        cls = (p["구분"] if p is not None and isinstance(p["구분"], str) else "")
        plist.append({"n": n, "c": code, "r": nfc(u["하천"]) if isinstance(u["하천"], str) else "기타",
                      "now": 1 if "현행" in cls else 0, "sg": (p["시군"] if p is not None and isinstance(p["시군"], str) else ""),
                      "lat": lat, "lon": lon,
                      "addr": (p["주소_목록"] if p is not None and isinstance(p["주소_목록"], str) else (u["주소"] if isinstance(u["주소"], str) else ""))})
    # 마지막 채수월이 최근이면 현행(구분 없는 지점 포함)
    lastm = raw.groupby("지점명")["시트연월"].max().to_dict()
    for p in plist:
        p["last"] = lastm.get(p["n"], "")
        if not p["now"] and p["last"] >= m1:
            p["now"] = 1

    # 종단 순서: 설정/종단순서.csv 가 있으면 그 순서, 없으면 지점코드 순서로 만들어 저장
    of = find(set_dir, ORDER_FILE, must=False)
    order, joins = {}, {}
    if of:
        try:
            o = read_csv(of, dtype=str)
            for _, r in o.iterrows():
                order[nfc(r["지점명"])] = (nfc(r["하천"]), float(r["순서"]))
                tj, tp = r.get("합류하천"), r.get("합류위치")
                if isinstance(tj, str) and tj.strip():
                    joins[nfc(r["하천"])] = (nfc(tj.strip()), fnum(tp))
        except Exception as e:  # noqa: BLE001
            warns.append(f"설정/{ORDER_FILE} 를 읽지 못해 지점코드 순서를 씀: {e}")
            order = {}
    plist.sort(key=lambda p: (p["r"], code_num(p["c"]) if p["c"] else 9000, p["n"]))
    seq = {}
    for p in plist:
        if p["n"] in order:
            p["r"], p["ord"] = order[p["n"]]
        else:
            seq[p["r"]] = seq.get(p["r"], 0) + 1
            p["ord"] = float(seq[p["r"]])
            if order:
                warns.append(f"종단순서.csv 에 없는 지점 '{p['n']}' → {p['r']} 맨 뒤({int(p['ord'])})로 둠")
    if not of:
        set_dir.mkdir(parents=True, exist_ok=True)
        rows = [{"하천": p["r"], "순서": int(p["ord"]), "지점명": p["n"], "지점코드": p["c"], "합류하천": "", "합류위치": "",
                 "설명": "순서 1 = 최상류. 합류하천·합류위치(본류 순서 몇 번 지점 아래)는 그 하천 첫 줄에만"} for p in plist]
        pd.DataFrame(rows).to_csv(set_dir / ORDER_FILE, index=False, encoding="utf-8-sig")
        warns.append(f"설정/{ORDER_FILE} 를 새로 만들었습니다(지점코드 순서 = 상류→하류로 가정, 확인 필요)")
    plist.sort(key=lambda p: (p["r"], p["ord"], p["n"]))

    # 가까운 자동측정소
    for p in plist:
        p["near"] = ""
        if p["lat"] is None:
            continue
        best = None
        for a in autos:
            if AUTO_RIVER.get(a["n"]) and AUTO_RIVER[a["n"]] != p["r"]:
                continue
            km = hav_km(p["lat"], p["lon"], a["lat"], a["lon"])
            if km <= NEAR_KM and (best is None or km < best[1]):
                best = (a["n"], km)
        if best:
            p["near"], p["nearKm"] = best[0], round(best[1], 2)

    pidx = {p["n"]: i for i, p in enumerate(plist)}
    P, Mn = len(plist), len(allm)
    vals = {k: np.full((P, Mn), np.nan) for k, *_ in LAB_ITEMS}
    day = [[None] * Mn for _ in range(P)]
    flag = [[None] * Mn for _ in range(P)]
    for _, r in raw.iterrows():
        i, j = pidx[r["지점명"]], midx.get(r["시트연월"])
        if j is None:
            continue
        for k, *_ in LAB_ITEMS:
            vals[k][i, j] = fnum(r.get(k))
        day[i][j] = r["채취일"] if isinstance(r["채취일"], str) else None
        if isinstance(r["표시"], str) and r["표시"]:
            flag[i][j] = r["표시"]
    qc["lab_flags"] = raw["표시"].fillna("").str.split(";").explode().loc[lambda s: s != ""].value_counts().to_dict()
    qc["lab_flag_rows"] = [{"n": r["지점명"], "m": r["시트연월"], "d": r["채취일"] if isinstance(r["채취일"], str) else "",
                            "f": r["표시"]} for _, r in raw[raw["표시"].notna()].iterrows()]
    rivers = []
    for rv in sorted({p["r"] for p in plist}, key=lambda x: (-sum(1 for p in plist if p["r"] == x), x)):
        j = joins.get(rv)
        rivers.append({"n": rv, "pts": [pidx[p["n"]] for p in plist if p["r"] == rv],
                       "join": j[0] if j else "", "joinAt": j[1] if j else None})

    # 처리장 방류수 색도
    col = read_csv(find(d, "연구원_처리장색도.csv"), dtype=str)
    col["시설"] = col["시설"].map(nfc)
    sites = sorted(col["시설"].unique())
    crow = []
    for _, r in col.iterrows():
        v = fnum(r["색도"])
        if v is None or not isinstance(r["채취일"], str):
            continue
        crow.append([sites.index(r["시설"]), r["채취일"], v])

    out = {"months": allm, "pts": plist, "rivers": rivers,
           "items": [{"k": k, "n": n, "u": u} for k, n, u, _ in LAB_ITEMS],
           "v": {k: [arr(vals[k][i], nd) for i in range(P)] for k, _, _, nd in LAB_ITEMS},
           "day": day, "flag": flag,
           "color": {"sites": sites, "rows": crow}}
    return out


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 2. 수질자동측정망(일)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def build_auto_meta(research, cfg):
    d = find(research, "data_tms")
    loc = read_csv(find(d, "수질자동측정망_location_result.csv"), dtype=str)
    loc["지점"] = loc["지점"].map(nfc)
    out = []
    for s in cfg["RIVER_STATIONS"]:
        r = loc[loc["지점"] == nfc(s)]
        if r.empty:
            continue
        r = r.iloc[0]
        out.append({"n": s, "lat": fnum(r["위도"]), "lon": fnum(r["경도"]), "addr": r.get("위치(지번)", "") or "",
                    "down": cfg["STATION_DOWN"].get(s, ""), "flowObs": cfg["RIVER_FLOW_OBS"].get(s, [])})
    return out


def build_auto(research, cfg, autos, d0, nd, qc):
    d = find(research, "data_tms")
    raw = read_csv(find(d, "수질자동측정망_data.csv"), dtype={"측정소": str})
    raw["측정소"] = raw["측정소"].map(nfc)
    raw["날짜"] = pd.to_datetime(raw["날짜"], errors="coerce")
    raw = raw[raw["날짜"].notna()]
    raw["di"] = (raw["날짜"] - pd.Timestamp(d0)).dt.days
    raw = raw[(raw["di"] >= 0) & (raw["di"] < nd)]
    v, rng_cnt, last = {}, {}, {}
    for col, k, *_rest in AUTO_ITEMS:
        nd_ = _rest[-1]
        lo, hi = cfg["RIVER_RANGE"].get(k, (-1e9, 1e9))
        v[k] = []
        for a in autos:
            s = raw[raw["측정소"] == a["n"]]
            x = np.full(nd, np.nan)
            vals = pd.to_numeric(s[col], errors="coerce").to_numpy(float) if col in s else np.array([])
            bad = (vals < lo) | (vals > hi)
            rng_cnt[f"{a['n']}:{k}"] = int(bad.sum())
            vals = np.where(bad, np.nan, vals)
            x[s["di"].to_numpy(int)] = vals
            v[k].append(arr(x, nd_))
    for a in autos:
        s = raw[raw["측정소"] == a["n"]]
        last[a["n"]] = s["날짜"].max().strftime("%Y-%m-%d") if len(s) else ""
    qc["auto_range"] = {k: c for k, c in rng_cnt.items() if c}
    return {"items": [{"k": k, "n": n, "u": u} for _, k, n, u, _ in AUTO_ITEMS], "v": v, "last": last}


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 3. 방류수 TMS(일)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def build_tms(research, cfg, d0, nd, warns, qc):
    d = find(research, "data_tms")
    sites = []
    ana = cfg["_ana"]
    sb = find(find(ana, "00_설정", must=False) or Path("/nonexistent"), "site_basin.csv", must=False) if ana else None
    loc = read_csv(find(d, "하수폐수측정망_location.csv"), dtype=str)
    loc["사업소"] = loc["사업소"].map(nfc)
    fac = read_csv(find(d, "하수폐수측정망_location_facility.csv"), dtype=str)
    fac["site"] = fac["site"].map(nfc)
    if sb:
        t = read_csv(sb, dtype=str)
        t["site"] = t["site"].map(nfc)
        t = t[t["in_scope"].astype(str).str.strip() == "1"]
        for _, r in t.iterrows():
            if r["site"] in cfg["EXCLUDE_SITES"]:
                continue
            sites.append({"n": r["site"], "type": r.get("type", "") or "", "sg": r.get("sigun", "") or "",
                          "cap": fnum(r.get("capacity_m3d")), "proc": r.get("process", "") if isinstance(r.get("process"), str) else "",
                          "lat": fnum(r.get("lat")), "lon": fnum(r.get("lon")), "recv": r.get("receiving_station", "") or ""})
        qc["tms_scope"] = "site_basin.csv in_scope=1"
    else:
        warns.append("site_basin.csv 가 없어 시군 이름으로 처리장을 골랐습니다(받는 측정망 미지정)")
        qc["tms_scope"] = "시군 이름"
    raw = read_csv(find(d, "하수폐수측정망_data.csv"), dtype={"사업장명": str, "일자": str, "연도": str})
    raw["사업장명"] = raw["사업장명"].map(nfc)
    if not sites:
        keys = [s.replace("시", "").replace("군", "") for s in cfg["SIGUN"]]
        names = sorted(n for n in raw["사업장명"].unique() if any(k in n for k in keys) and "남양주" not in n
                       and n not in cfg["EXCLUDE_SITES"])
        sites = [{"n": n, "type": "", "sg": "", "cap": None, "proc": "", "lat": None, "lon": None, "recv": ""} for n in names]
    names = {s["n"] for s in sites}
    raw = raw[raw["사업장명"].isin(names)].copy()
    md = raw["일자"].str.extract(r"(\d+)\D+(\d+)")
    raw["날짜"] = pd.to_datetime(raw["연도"].str.strip() + "-" + md[0] + "-" + md[1], errors="coerce")
    raw = raw[raw["날짜"].notna()]
    raw["di"] = (raw["날짜"] - pd.Timestamp(d0)).dt.days
    raw = raw[(raw["di"] >= 0) & (raw["di"] < nd)]
    for k, *_ in TMS_ITEMS:
        raw[f"{k}_c"] = pd.to_numeric(raw[f"{k}_측정값"], errors="coerce")
        raw[f"{k}_l"] = pd.to_numeric(raw[f"{k}_배출량"], errors="coerce")
    cks, lks = [f"{k}_c" for k, *_ in TMS_ITEMS], [f"{k}_l" for k, *_ in TMS_ITEMS]
    nod = (raw[cks + lks].fillna(0) == 0).all(axis=1)          # 무방류일: 네 항목 농도·배출량 모두 0
    raw["nod"] = nod
    cnt = {"zero": 0, "range": 0, "nodischarge": int(nod.sum())}
    # 방류구별 유량 역산(m³/d) = 배출량(kg/d) ÷ 농도(mg/L) × 1000 (TN → TOC → SS → TP 순으로 쓸 수 있는 것)
    q = pd.Series(np.nan, index=raw.index)
    for k in ["TN", "TOC", "SS", "TP"]:
        c, l = raw[f"{k}_c"], raw[f"{k}_l"]
        ok = q.isna() & (c > 0) & (l > 0) & (c <= cfg["EFF_CAP"].get(k, 1e9))
        q[ok] = l[ok] / c[ok] * 1000
    q[nod] = 0
    raw["q"] = q
    for k, *_ in TMS_ITEMS:
        c, l = raw[f"{k}_c"], raw[f"{k}_l"]
        z = (c == 0) & ~nod
        r = c > cfg["EFF_CAP"].get(k, 1e9)
        cnt["zero"] += int(z.sum())
        cnt["range"] += int(r.sum())
        raw.loc[z | r, f"{k}_c"] = np.nan
        raw.loc[r, f"{k}_l"] = np.nan
        raw.loc[z & (l == 0), f"{k}_l"] = np.nan          # 농도 0·배출량 0 (무방류 아님) = 결측
        raw.loc[nod, f"{k}_l"] = 0
        raw.loc[nod, f"{k}_c"] = np.nan
    # 사업장·날짜별 합(방류구 여러 개면 부하·유량 합, 농도 = 부하 합 ÷ 유량 합)
    g = raw.groupby(["사업장명", "di"])
    agg = g[lks + ["q"]].sum(min_count=1)
    agg["nod"] = g["nod"].all()
    agg["nout"] = g.size()
    conc = {}
    for k, *_ in TMS_ITEMS:
        one = g[f"{k}_c"].mean()
        mix = agg[f"{k}_l"] / agg["q"] * 1000
        conc[k] = one.where(agg["nout"] == 1, mix)
    C = {k: [] for k, *_ in TMS_ITEMS}
    L = {k: [] for k, *_ in TMS_ITEMS}
    Q, NOD, last = [], [], {}
    for s in sites:
        n = s["n"]
        if n not in agg.index.get_level_values(0):
            warns.append(f"방류수 TMS 에 '{n}' 자료가 없습니다")
            for k, *_ in TMS_ITEMS:
                C[k].append([None] * nd)
                L[k].append([None] * nd)
            Q.append([None] * nd)
            NOD.append([])
            last[n] = ""
            continue
        a = agg.loc[n]
        idx = a.index.to_numpy(int)
        for k, _, _, ndp in TMS_ITEMS:
            x = np.full(nd, np.nan)
            x[idx] = conc[k].loc[n].to_numpy(float)
            C[k].append(arr(x, ndp))
            y = np.full(nd, np.nan)
            y[idx] = a[f"{k}_l"].to_numpy(float)
            L[k].append(arr(y, 3))
        y = np.full(nd, np.nan)
        y[idx] = a["q"].to_numpy(float)
        Q.append(arr(y, 0))
        NOD.append([int(i) for i in idx[a["nod"].to_numpy(bool)]])
        last[n] = (pd.Timestamp(d0) + pd.Timedelta(days=int(idx.max()))).strftime("%Y-%m-%d")
        s["nout"] = int(a["nout"].max())
    qc["tms"] = cnt
    return {"sites": sites, "items": [{"k": k, "n": n, "u": u} for k, n, u, _ in TMS_ITEMS],
            "c": C, "l": L, "q": Q, "nod": NOD, "last": last}


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 4. 기상·유량(일)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def in_box(lat, lon, bb):
    return lat is not None and lon is not None and bb["lat"][0] <= lat <= bb["lat"][1] and bb["lon"][0] <= lon <= bb["lon"][1]


def build_weather(research, cfg, d0, nd):
    d = find(research, "data_weather")
    bb = cfg["BBOX"]
    ws = read_csv(find(d, "weather_stations.csv"), dtype=str)
    w = read_csv(find(d, "weather_daily.csv"), dtype={"stn": str})
    w["date"] = pd.to_datetime(w["date"], errors="coerce")
    w["di"] = (w["date"] - pd.Timestamp(d0)).dt.days
    w = w[(w["di"] >= 0) & (w["di"] < nd)]
    rain_st, rain_v, ta_st, ta_v, last = [], [], [], [], {}
    for _, r in ws.iterrows():
        lat, lon = fnum(r["위도"]), fnum(r["경도"])
        if not in_box(lat, lon, bb):
            continue
        s = w[w["stn"] == str(r["지점"])]
        if s.empty:
            continue
        st = {"c": str(r["지점"]), "n": nfc(r["지점명"]), "lat": lat, "lon": lon, "src": r["구분"]}
        x = np.full(nd, np.nan)
        x[s["di"].to_numpy(int)] = pd.to_numeric(s["rain_mm"], errors="coerce").to_numpy(float)
        if np.isfinite(x).any():
            rain_st.append(st)
            rain_v.append(x)
        if r["구분"] == "ASOS" and "ta_mean" in s:
            t = np.full(nd, np.nan)
            t[s["di"].to_numpy(int)] = pd.to_numeric(s["ta_mean"], errors="coerce").to_numpy(float)
            if np.isfinite(t).any():
                ta_st.append(st)
                ta_v.append(t)
        last[st["c"]] = s["date"].max().strftime("%Y-%m-%d")
    hr = [i for i, s in enumerate(rain_st) if s["src"] != "ASOS"] or list(range(len(rain_st)))
    with np.errstate(all="ignore"):
        basin = np.nanmean(np.vstack([rain_v[i] for i in hr]), axis=0) if hr else np.full(nd, np.nan)
        tmean = np.nanmean(np.vstack(ta_v), axis=0) if ta_v else np.full(nd, np.nan)
    return {"rain": {"st": rain_st, "v": [arr(x, 1) for x in rain_v], "basin": arr(basin, 1), "nBasin": len(hr)},
            "ta": {"st": ta_st, "v": [arr(x, 1) for x in ta_v], "mean": arr(tmean, 1)}, "last": last}


def build_flow(research, cfg, autos, d0, nd):
    d = find(research, "data_weather")
    bb = cfg["BBOX"]
    obs = read_csv(find(d, "obs_stations.csv"), dtype=str)
    obs = obs[obs["kind"] == "flow"]
    f = read_csv(find(d, "flow_daily.csv"), dtype={"obscd": str})
    f["date"] = pd.to_datetime(f["date"], errors="coerce")
    f["di"] = (f["date"] - pd.Timestamp(d0)).dt.days
    f = f[(f["di"] >= 0) & (f["di"] < nd)]
    need = {c.lstrip("-") for a in autos for c in a["flowObs"]}
    st, vv, mats, last = [], [], {}, {}
    for _, r in obs.iterrows():
        lat, lon = fnum(r["lat"]), fnum(r["lon"])
        c = str(r["code"])
        if not (in_box(lat, lon, bb) or c in need):
            continue
        s = f[f["obscd"] == c]
        x = np.full(nd, np.nan)
        x[s["di"].to_numpy(int)] = pd.to_numeric(s["flow_cms"], errors="coerce").to_numpy(float)
        if not np.isfinite(x).any():
            continue
        allzero = bool(np.nanmax(np.abs(x)) == 0)
        st.append({"c": c, "n": nfc(r["name"]), "lat": lat, "lon": lon, "zero": 1 if allzero else 0, "use": 1 if c in need else 0})
        vv.append(arr(x, 2))
        mats[c] = x
        last[c] = s.loc[s["flow_cms"].notna(), "date"].max().strftime("%Y-%m-%d") if s["flow_cms"].notna().any() else ""
    # 측정망별 유량 = 관측소 합(앞에 '-' 는 빼기). 하나라도 빠진 날은 비움
    stq = {}
    for a in autos:
        tot = np.zeros(nd)
        ok = bool(a["flowObs"])
        for c in a["flowObs"]:
            x = mats.get(c.lstrip("-"))
            if x is None:
                ok = False
                break
            tot = tot + (-x if c.startswith("-") else x)
        stq[a["n"]] = arr(tot, 2) if ok else [None] * nd
    return {"st": st, "v": vv, "station": stq, "last": last}


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 5. 연구 진행(분석 결과 요약 MD)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def build_research(cfg):
    ana = cfg["_ana"]
    out = {"steps": [], "list": "", "basis": "", "index": "", "end": cfg.get("END", ""), "start": cfg.get("START", "")}
    if not ana:
        return out
    res = ana / "results"
    docs = find(ana, "docs", must=False)
    lst = find(docs, "분석_목록.md", must=False) if docs else None
    if lst:
        out["list"] = lst.read_text(encoding="utf-8")
    b = find(res, "00_자료기준.md", must=False) if res.exists() else None
    if b:
        out["basis"] = b.read_text(encoding="utf-8")
    ix = find(res, "00_INDEX.md", must=False) if res.exists() else None
    if ix:
        out["index"] = ix.read_text(encoding="utf-8")
    if res.exists():
        for p in sorted(res.glob("*_summary.md"), key=lambda q: nfc(q.name)):
            t = p.read_text(encoding="utf-8")
            m = re.match(r"#\s*(.+)", t)
            out["steps"].append({"code": nfc(p.name).split("_")[0], "title": (m.group(1).strip() if m else nfc(p.name)),
                                 "md": t, "mtime": datetime.fromtimestamp(p.stat().st_mtime).strftime("%Y-%m-%d %H:%M")})
    order = {"h": 0, "a": 1, "b": 2, "m": 3}
    out["steps"].sort(key=lambda s: (order.get(s["code"][0], 9), s["code"]))
    return out


# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# 전체
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
def read_env_key(root):
    """프로그램 폴더의 .env 에서 VWORLD_API_KEY 를 읽는다(--key 로 빌드할 때만). 값은 출력하지 않는다."""
    p = find(root, ".env", must=False)
    if not p:
        return ""
    for ln in p.read_text(encoding="utf-8", errors="ignore").splitlines():
        m = re.match(r"\s*VWORLD_API_KEY\s*=\s*(.+?)\s*$", ln)
        if m:
            return m.group(1).strip().strip('"').strip("'")
    return ""


def build_data(root, src_override=None):
    """root = 프로그램 폴더. 돌려줌: (D, 경고 목록)"""
    warns, qc = [], {}
    research = locate_research(root, src_override)
    cfg = load_config(research, warns)
    set_dir = find(root, "설정", must=False) or (Path(root) / "설정")
    d0 = pd.Timestamp(cfg["START"]).strftime("%Y-%m-%d")
    autos = build_auto_meta(research, cfg)

    # 날짜 축 끝 = 받은 원자료 중 가장 늦은 날
    ends = []
    for sub, name, col in [("data_tms", "수질자동측정망_data.csv", "날짜"), ("data_weather", "weather_daily.csv", "date")]:
        s = read_csv(find(find(research, sub), name), usecols=[col])[col]
        ends.append(pd.to_datetime(s, errors="coerce").max())
    dend = max(e for e in ends if pd.notna(e))
    nd = int((dend - pd.Timestamp(d0)).days) + 1

    lab = build_lab(research, set_dir, autos, warns, qc)
    auto = build_auto(research, cfg, autos, d0, nd, qc)
    tms = build_tms(research, cfg, d0, nd, warns, qc)
    wx = build_weather(research, cfg, d0, nd)
    flow = build_flow(research, cfg, autos, d0, nd)
    res = build_research(cfg)
    auto["st"] = autos

    D = {
        "meta": {"built": datetime.now().strftime("%Y-%m-%d %H:%M"), "cfgSrc": cfg["_src"],
                 "research": nfc(research.name), "sigun": cfg["SIGUN"], "anaStart": cfg["START"], "anaEnd": cfg["END"],
                 "nearKm": NEAR_KM, "warns": list(warns), "vworldKey": ""},
        "days": {"start": d0, "n": nd},
        "grades": {"names": GRADE_NAMES, "v": GRADES},
        "lab": lab, "auto": auto, "tms": tms, "wx": wx, "flow": flow, "qc": qc, "research": res,
    }
    return D, warns


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", help="연구사업 폴더 위치(없으면 자동으로 찾음)")
    a = ap.parse_args()
    root = Path(__file__).resolve().parent.parent
    D, warns = build_data(root, a.src)
    s = json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    print(f"자료 크기 {len(s.encode('utf-8')) / 1e6:.1f} MB · 날짜 {D['days']['start']} 부터 {D['days']['n']}일")
    print(f"연구원 지점 {len(D['lab']['pts'])} · 월 {len(D['lab']['months'])} · 자동측정소 {len(D['auto']['st'])} · "
          f"처리장 {len(D['tms']['sites'])} · 우량계 {len(D['wx']['rain']['st'])} · 유량 {len(D['flow']['st'])}")
    for w in warns:
        print("[경고]", w)


if __name__ == "__main__":
    sys.exit(main())
