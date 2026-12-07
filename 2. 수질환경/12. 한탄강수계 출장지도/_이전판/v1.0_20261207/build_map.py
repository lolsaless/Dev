# -*- coding: utf-8 -*-
"""한탄강 수계 출장용 지도 만들기 (표준 라이브러리만 사용, 맥·윈도우 공통)

실행:  python build_map.py            → 한탄강수계_출장지도.html
      python build_map.py --embed-key  → .env 의 VWORLD_KEY 를 HTML 에 넣음(외부 공유 금지)

입력 : 01_자료/ (원본에서 복사한 것, 고치지 않음)
출력 : 02_지도자료/ (범위로 추린 표·가벼운 geojson), 한탄강수계_출장지도.html (한 파일, 오프라인 열람)
"""
from __future__ import annotations

import argparse
import csv
import json
import struct
import sys
import unicodedata
from datetime import datetime
from pathlib import Path

BASE = Path(__file__).resolve().parent
SRC = BASE / "01_자료"
OUT = BASE / "02_지도자료"
VENDOR = BASE / "vendor"
HTML_OUT = BASE / "한탄강수계_출장지도.html"

# 한탄강 수계 범위: 자동측정소 4곳 + site_basin.csv 의 in_scope=1 처리시설
STATIONS = ["포천", "한탄강", "신천", "미산"]
KRF_BASINS = ["KRF_3.0_Hantan_1022", "KRF_3.0_ImjingangsangRyu_1021", "KRF_3.0_ImjinHaryu_1023"]

# 단순화 허용오차(도). 0.00001도 ≈ 1 m
TOL_RIVER = 0.00002   # 하천 면(실폭하천) ≈ 2 m
TOL_CATCH = 0.0001    # 집수구역 ≈ 10 m
TOL_REACH = 0.00003   # KRF 구간 ≈ 3 m
ND = 5                # 좌표 소수 자리(≈1 m)


# ───────────────────────── 공통 도구 ─────────────────────────
def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", str(s))


def find(folder: Path, name: str) -> Path:
    """맥(NFD)·윈도우(NFC) 파일 이름 차이를 무시하고 찾기"""
    want = nfc(name).lower()
    for p in folder.iterdir():
        if nfc(p.name).lower() == want:
            return p
    raise FileNotFoundError(f"{folder / name} 없음")


def find_suffix(folder: Path, suffix: str) -> Path:
    want = nfc(suffix).lower()
    hits = [p for p in folder.iterdir() if nfc(p.name).lower().endswith(want)]
    if len(hits) != 1:
        raise FileNotFoundError(f"{folder} 안에 *{suffix} 가 {len(hits)}개")
    return hits[0]


def read_csv(path: Path) -> list[dict]:
    for enc in ("utf-8-sig", "cp949"):
        try:
            with open(path, encoding=enc, newline="") as f:
                return [{nfc(k): nfc(v or "").strip() for k, v in r.items() if k} for r in csv.DictReader(f)]
        except UnicodeDecodeError:
            continue
    raise UnicodeDecodeError("csv", b"", 0, 1, str(path))


def write_csv(path: Path, rows: list[dict]):
    path.parent.mkdir(parents=True, exist_ok=True)
    keys = list(rows[0].keys()) if rows else []
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys)
        w.writeheader()
        w.writerows(rows)


def fnum(x):
    try:
        v = float(str(x).replace(",", ""))
        return v if v == v else None
    except (TypeError, ValueError):
        return None


# ───────────────────────── 단순화 ─────────────────────────
def _dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    t2 = tol * tol
    while stack:
        a, b = stack.pop()
        ax, ay = pts[a]
        bx, by = pts[b]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        best, bi = -1.0, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            if L2 == 0:
                d2 = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / L2))
                d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d2 > best:
                best, bi = d2, i
        if best > t2:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]


def simp(pts, tol, ring=False):
    pts = [(round(x, ND), round(y, ND)) for x, y in pts]
    out = [pts[0]] + [p for i, p in enumerate(pts[1:], 1) if p != pts[i - 1]]
    out = _dp(out, tol)
    if ring:
        if out[0] != out[-1]:
            out.append(out[0])
        if len(out) < 4:
            return None
    return [list(p) for p in out]


def simp_geom(g, tol):
    t = g["type"]
    if t == "Point":
        return {"type": t, "coordinates": [round(c, ND) for c in g["coordinates"][:2]]}
    if t == "LineString":
        return {"type": t, "coordinates": simp(g["coordinates"], tol)}
    if t == "MultiLineString":
        return {"type": t, "coordinates": [simp(l, tol) for l in g["coordinates"]]}
    if t == "Polygon":
        rings = [r for r in (simp(r, tol, True) for r in g["coordinates"]) if r]
        return {"type": t, "coordinates": rings} if rings else None
    if t == "MultiPolygon":
        polys = []
        for poly in g["coordinates"]:
            rings = [r for r in (simp(r, tol, True) for r in poly) if r]
            if rings:
                polys.append(rings)
        return {"type": t, "coordinates": polys} if polys else None
    return g


# ───────────────────────── shp·dbf 읽기(외부 패키지 없이) ─────────────────────────
def read_dbf(path: Path, enc="cp949"):
    b = path.read_bytes()
    n = struct.unpack("<I", b[4:8])[0]
    hlen, rlen = struct.unpack("<HH", b[8:12])
    fields, pos = [], 32
    while b[pos] != 0x0D:
        name = b[pos:pos + 11].split(b"\x00")[0].decode("ascii", "ignore")
        ftype = chr(b[pos + 11])
        flen = b[pos + 16]
        fields.append((name, ftype, flen))
        pos += 32
    rows = []
    for i in range(n):
        off = hlen + i * rlen
        rec = b[off:off + rlen]
        if rec[:1] == b"*":
            rows.append(None)
            continue
        p, row = 1, {}
        for name, ftype, flen in fields:
            raw = rec[p:p + flen]
            p += flen
            s = raw.decode(enc, "replace").strip().strip("\x00")
            if ftype in "NF":
                v = fnum(s)
                row[name] = (int(v) if v is not None and v.is_integer() and "." not in s else v) if s else None
            else:
                row[name] = nfc(s)
        rows.append(row)
    return rows


def _ring_area(r):
    return sum((r[i + 1][0] - r[i][0]) * (r[i + 1][1] + r[i][1]) for i in range(len(r) - 1))


def read_shp(path: Path):
    b = path.read_bytes()
    pos, geoms = 100, []
    while pos + 8 <= len(b):
        _, clen = struct.unpack(">ii", b[pos:pos + 8])
        c = b[pos + 8:pos + 8 + clen * 2]
        pos += 8 + clen * 2
        st = struct.unpack("<i", c[:4])[0]
        if st == 0:
            geoms.append(None)
        elif st in (1, 11, 21):
            x, y = struct.unpack("<2d", c[4:20])
            geoms.append({"type": "Point", "coordinates": [x, y]})
        elif st in (3, 13, 23, 5, 15, 25):
            npart, npt = struct.unpack("<2i", c[36:44])
            parts = list(struct.unpack(f"<{npart}i", c[44:44 + 4 * npart])) + [npt]
            o = 44 + 4 * npart
            xy = struct.unpack(f"<{2 * npt}d", c[o:o + 16 * npt])
            pts = [(xy[2 * k], xy[2 * k + 1]) for k in range(npt)]
            rings = [pts[parts[k]:parts[k + 1]] for k in range(npart)]
            if st in (3, 13, 23):
                geoms.append({"type": "LineString", "coordinates": rings[0]} if npart == 1
                             else {"type": "MultiLineString", "coordinates": rings})
            else:  # 시계방향 = 바깥 고리, 반시계 = 구멍
                polys = []
                for r in rings:
                    if _ring_area(r) >= 0 or not polys:
                        polys.append([r])
                    else:
                        polys[-1].append(r)
                geoms.append({"type": "Polygon", "coordinates": polys[0]} if len(polys) == 1
                             else {"type": "MultiPolygon", "coordinates": polys})
        else:
            geoms.append(None)
    return geoms


def shp_features(folder: Path, layer: str, keep: list[str], tol: float):
    shp = find_suffix(folder, f"{layer}.shp")
    dbf = find_suffix(folder, f"{layer}.dbf")
    geoms, rows = read_shp(shp), read_dbf(dbf)
    feats = []
    for g, r in zip(geoms, rows):
        if g is None or r is None:
            continue
        g = simp_geom(g, tol)
        if g is None:
            continue
        props = {k: r.get(k) for k in keep if r.get(k) not in (None, "")}
        if isinstance(props.get("AREA"), float):
            props["AREA"] = round(props["AREA"], 2)
        feats.append({"type": "Feature", "properties": props, "geometry": g})
    return feats, (list(rows[0].keys()) if rows and rows[0] else [])


# ───────────────────────── 자료 만들기 ─────────────────────────
def build_points():
    d = SRC / "처리시설"
    basin = read_csv(find(d, "site_basin.csv"))
    loc = read_csv(find(d, "위치확정.csv"))
    fac = {r["site"]: r for r in read_csv(find(d, "TMS_부착사업소_site_facility.csv"))}
    addr = {r["사업소"]: r for r in read_csv(find(d, "TMS_부착사업소_위경도.csv"))}
    codes = {}
    for r in read_csv(find(d, "site_list_2024Q1.csv")):
        nm = r["site_name"]
        if not nm.startswith("[폐쇄]"):
            codes[nm] = r["value"]
    locmap = {(r["kind"], r["name"]): r for r in loc}

    def coord(kind, name, lat0=None, lon0=None):
        r = locmap.get((kind, name))
        if r:
            lat, lon = fnum(r["lat"]), fnum(r["lon"])
            if lat and lon:
                return lat, lon, "위치확정.csv(수정 좌표)"
            lat, lon = fnum(r["lat_src"]), fnum(r["lon_src"])
            if lat and lon:
                return lat, lon, "위치확정.csv(원 좌표)"
        if lat0 and lon0:
            return lat0, lon0, "site_basin.csv"
        return None, None, "좌표 없음"

    plants, warn = [], []
    for r in basin:
        if r.get("in_scope") != "1":
            continue
        s = r["site"]
        lat, lon, how = coord("TMS", s, fnum(r.get("lat")), fnum(r.get("lon")))
        f, a = fac.get(s, {}), dict(addr.get(s, {}))
        if not f and r.get("type") == "하수":
            warn.append(f"기본정보 없음(site_facility): {s}")
        if not a:
            warn.append(f"주소 없음(위경도): {s}")
        elif not a.get("주소", "").startswith("경기"):
            warn.append(f"주소 지오코딩 오류로 비움: {s} ({a.get('주소')} → {a.get('변환주소')})")
            a["주소"] = ""
        elif lat is not None and fnum(a.get("위도")) and fnum(a.get("경도")):
            dk = ((lat - fnum(a["위도"])) * 111.0) ** 2 + ((lon - fnum(a["경도"])) * 88.0) ** 2
            if dk > 1.0:
                warn.append(f"주소 좌표와 지도 좌표가 {dk ** 0.5:.1f} km 다름: {s} (지도는 {how})")
        if s not in codes:
            warn.append(f"TMS 코드 못 찾음(site_list): {s}")
        if lat is None:
            warn.append(f"좌표 없음: {s}")
            continue
        plants.append({
            "이름": s, "구분": r.get("type", ""), "시군": r.get("sigun") or f.get("sigun", ""),
            "주소": a.get("주소", ""),
            "시설용량_m3일": fnum(r.get("capacity_m3d")) or fnum(f.get("capacity_m3d")),
            "처리공법": r.get("process") or f.get("process", ""),
            "가동개시": f.get("start_date", ""), "증설": f.get("expansion_date", ""),
            "처리인구": fnum(f.get("service_pop")), "TMS코드": codes.get(s, ""),
            "받는측정소": r.get("receiving_station", ""), "측정소까지_km": fnum(r.get("km_to_station")),
            "중권역": r.get("midbasin_auto", ""), "근거": r.get("basis", ""), "비고": r.get("note", ""),
            "위도": round(lat, 6), "경도": round(lon, 6), "좌표출처": how,
        })

    st_addr = {r["지점"]: r for r in read_csv(find(SRC / "하천TMS", "수질자동측정망_location_result.csv"))}
    stations = []
    for s in STATIONS:
        lat, lon, how = coord("자동측정소", s)
        a = st_addr.get(s, {})
        if lat is None:
            lat, lon, how = fnum(a.get("위도")), fnum(a.get("경도")), "location_result.csv"
        if lat is None:
            warn.append(f"측정소 좌표 없음: {s}")
            continue
        n = sum(1 for p in plants if p["받는측정소"] == s)
        stations.append({"이름": s, "주소": a.get("위치(도로명)", ""), "지번": a.get("위치(지번)", ""),
                         "위도": round(lat, 6), "경도": round(lon, 6), "좌표출처": how, "상류처리시설수": n})
    return plants, stations, warn


def build_krf():
    reach, catch, node = [], [], []
    for b in KRF_BASINS:
        folder = find(SRC / "KRF", b)
        f, _ = shp_features(folder, "REACH", ["RCH_DID", "DC_RIV_NM", "RCH_LEN", "CUM_AREA"], TOL_REACH)
        reach += f
        f, _ = shp_features(folder, "CATCHMENT", ["CAT_DID", "SB_NM", "MB_NM", "AREA"], TOL_CATCH)
        catch += f
        f, cols = shp_features(folder, "NODE", ["NODE_DID", "WAM_NM", "WGM_NM", "WTM_NM", "DC_RIV_NM"], 0)
        node += [x for x in f if any(x["properties"].get(k) for k in ("WAM_NM", "WGM_NM", "WTM_NM"))]
    return reach, catch, node


def build_rivers():
    src = find(SRC / "하천면지도", "rivers.geojson")
    with open(src, encoding="utf-8") as fh:
        d = json.load(fh)
    keep_props = ("NAME", "RVNM", "하천명")
    feats = []
    for ft in d["features"]:
        g = simp_geom(ft["geometry"], TOL_RIVER) if ft.get("geometry") else None
        if g:
            p = {k: v for k, v in (ft.get("properties") or {}).items() if k in keep_props and v}
            feats.append({"type": "Feature", "properties": p, "geometry": g})
    area = json.loads(find(SRC / "하천면지도", "area.geojson").read_text(encoding="utf-8"))
    return feats, area


def fc(feats):
    return {"type": "FeatureCollection", "features": feats}


def read_env_key():
    p = BASE / ".env"
    if not p.exists():
        return ""
    for line in p.read_text(encoding="utf-8-sig").splitlines():
        if line.strip().startswith("VWORLD_KEY"):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    return ""


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--embed-key", action="store_true", help=".env 의 VWORLD_KEY 를 HTML 에 넣기(공유 금지)")
    args = ap.parse_args()

    plants, stations, warn = build_points()
    reach, catch, node = build_krf()
    rivers, area = build_rivers()

    OUT.mkdir(exist_ok=True)
    write_csv(OUT / "처리시설_한탄강수계.csv", plants)
    write_csv(OUT / "하천TMS_한탄강수계.csv", stations)
    layers = {"rivers": fc(rivers), "reach": fc(reach), "catch": fc(catch), "node": fc(node)}
    for k, v in layers.items():
        (OUT / f"{k}.geojson").write_text(json.dumps(v, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    key = read_env_key() if args.embed_key else ""
    if args.embed_key and not key:
        warn.append(".env 에 VWORLD_KEY 가 없어 키 없이 만들었습니다")
    data = {
        "meta": {"built": datetime.now().strftime("%Y-%m-%d %H:%M"), "vworldKey": key,
                 "stations": STATIONS},
        "plants": plants, "stations": stations, **layers, "area": area,
    }
    tpl = find(BASE, "map_template.html").read_text(encoding="utf-8")
    js = json.dumps(data, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    html = (tpl.replace("/*LEAFLET_CSS*/", find(VENDOR, "leaflet.css").read_text(encoding="utf-8"))
               .replace("/*LEAFLET_JS*/", find(VENDOR, "leaflet.js").read_text(encoding="utf-8"))
               .replace("/*DATA*/null", js))
    HTML_OUT.write_text(html, encoding="utf-8")

    print(f"처리시설 {len(plants)}곳, 하천TMS {len(stations)}곳")
    print(f"하천 면 {len(rivers)}개, KRF 구간 {len(reach)} · 집수구역 {len(catch)} · 측정 결절점 {len(node)}")
    for k in layers:
        print(f"  {k}.geojson {(OUT / f'{k}.geojson').stat().st_size / 1e6:.1f} MB")
    print(f"→ {HTML_OUT.name} {HTML_OUT.stat().st_size / 1e6:.1f} MB")
    for w in warn:
        print("  [확인]", w)


if __name__ == "__main__":
    sys.exit(main())
