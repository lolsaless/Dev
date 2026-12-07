# -*- coding: utf-8 -*-
"""출장지도 공통 도구 (표준 라이브러리만 사용, 맥·윈도우 공통)

- 경로·한글 이름(NFC)·CSV 읽기/쓰기
- shp/dbf 읽기(외부 패키지 없이), 도형 단순화, 점-다각형 판정
- 국토지리정보원 UTM-K(EPSG:5179) → 경위도 변환
- 조사지점·중권역 판정
"""
from __future__ import annotations

import csv
import json
import math
import struct
import unicodedata
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
APP = TOOLS.parent                      # 출장지도_v2.2
ROOT = APP.parent                       # 12. 한탄강수계 출장지도
SRC = ROOT / "01_자료"                   # 원본 복사본(수정 금지)
OUT = APP / "02_지도자료"                # 빌드가 만드는 자료
CFG_DIR = APP / "설정"


# ───────────────────────── 기본 ─────────────────────────
def nfc(s) -> str:
    return unicodedata.normalize("NFC", str(s))


def find(folder: Path, name: str) -> Path:
    """맥(NFD)·윈도우(NFC) 파일 이름 차이를 무시하고 찾기"""
    want = nfc(name).lower()
    for p in folder.iterdir():
        if nfc(p.name).lower() == want:
            return p
    raise FileNotFoundError(f"{folder / name} 없음")


def find_suffix(folder: Path, suffix: str) -> Path:
    """'REACH.shp' → 한탄강REACH.shp, SRiver_Reach_1013.shp 모두 찾음(층 이름 + 확장자)"""
    want = nfc(suffix).lower()
    layer, ext = want.rsplit(".", 1)
    hits = [p for p in folder.iterdir() if nfc(p.name).lower().endswith(want)
            or (nfc(p.name).lower().endswith("." + ext) and layer in nfc(p.name).lower().rsplit(".", 1)[0].split("_"))]
    if len(hits) != 1:
        raise FileNotFoundError(f"{folder} 안에 *{suffix} 가 {len(hits)}개")
    return hits[0]


def read_csv(path: Path) -> list[dict]:
    for enc in ("utf-8-sig", "cp949"):
        try:
            with open(path, encoding=enc, newline="") as f:
                return [{nfc(k).strip(): nfc(v or "").strip() for k, v in r.items() if k}
                        for r in csv.DictReader(f)]
        except UnicodeDecodeError:
            continue
    raise UnicodeDecodeError("csv", b"", 0, 1, str(path))


def write_csv(path: Path, rows: list[dict], keys: list[str] | None = None):
    path.parent.mkdir(parents=True, exist_ok=True)
    keys = keys or (list(rows[0].keys()) if rows else [])
    with open(path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=keys, extrasaction="ignore")
        w.writeheader()
        w.writerows(rows)


def fnum(x):
    try:
        v = float(str(x).replace(",", "").strip())
        return v if v == v and abs(v) != float("inf") else None
    except (TypeError, ValueError):
        return None


def load_config() -> dict:
    cfg = json.loads((CFG_DIR / "설정.json").read_text(encoding="utf-8"))
    cfg["_mb"] = {m["이름"]: m for m in cfg["중권역"]}
    return cfg


def load_points_config() -> list[dict]:
    rows = read_csv(CFG_DIR / "조사지점.csv")
    return [r for r in rows if r.get("지점명")]


def km(lat1, lon1, lat2, lon2) -> float:
    p = math.pi / 180
    a = (math.sin((lat2 - lat1) * p / 2) ** 2
         + math.cos(lat1 * p) * math.cos(lat2 * p) * math.sin((lon2 - lon1) * p / 2) ** 2)
    return 12742 * math.asin(math.sqrt(a))


# ───────────────────────── UTM-K(EPSG:5179) → 경위도 ─────────────────────────
_A, _F = 6378137.0, 1 / 298.257222101          # GRS80
_E2 = _F * (2 - _F)
_EP2 = _E2 / (1 - _E2)
_K0, _LON0, _LAT0, _FE, _FN = 0.9996, math.radians(127.5), math.radians(38.0), 1_000_000.0, 2_000_000.0


def _mer(phi):
    e2 = _E2
    return _A * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * phi
                 - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * math.sin(2 * phi)
                 + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * math.sin(4 * phi)
                 - (35 * e2 ** 3 / 3072) * math.sin(6 * phi))


_M0 = _mer(_LAT0)
_E1 = (1 - math.sqrt(1 - _E2)) / (1 + math.sqrt(1 - _E2))


def utmk_to_lonlat(x, y):
    """Snyder(1987) 횡단 메르카토르 역변환. 오차 수 mm 수준"""
    m = _M0 + (y - _FN) / _K0
    mu = m / (_A * (1 - _E2 / 4 - 3 * _E2 ** 2 / 64 - 5 * _E2 ** 3 / 256))
    e1 = _E1
    phi1 = (mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * math.sin(2 * mu)
            + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * math.sin(4 * mu)
            + (151 * e1 ** 3 / 96) * math.sin(6 * mu) + (1097 * e1 ** 4 / 512) * math.sin(8 * mu))
    s, c, t = math.sin(phi1), math.cos(phi1), math.tan(phi1)
    c1 = _EP2 * c * c
    t1 = t * t
    n1 = _A / math.sqrt(1 - _E2 * s * s)
    r1 = _A * (1 - _E2) / (1 - _E2 * s * s) ** 1.5
    d = (x - _FE) / (n1 * _K0)
    lat = phi1 - (n1 * t / r1) * (d * d / 2 - (5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * _EP2) * d ** 4 / 24
                                  + (61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * _EP2 - 3 * c1 * c1) * d ** 6 / 720)
    lon = _LON0 + (d - (1 + 2 * t1 + c1) * d ** 3 / 6
                   + (5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * _EP2 + 24 * t1 * t1) * d ** 5 / 120) / c
    return math.degrees(lon), math.degrees(lat)


def lonlat_to_utmk(lon, lat):
    """정변환(범위 선택용)"""
    phi, lam = math.radians(lat), math.radians(lon)
    s, c, t = math.sin(phi), math.cos(phi), math.tan(phi)
    n = _A / math.sqrt(1 - _E2 * s * s)
    t2, c2 = t * t, _EP2 * c * c
    a = (lam - _LON0) * c
    m = _mer(phi)
    x = _FE + _K0 * n * (a + (1 - t2 + c2) * a ** 3 / 6 + (5 - 18 * t2 + t2 * t2 + 72 * c2 - 58 * _EP2) * a ** 5 / 120)
    y = _FN + _K0 * (m - _M0 + n * t * (a * a / 2 + (5 - t2 + 9 * c2 + 4 * c2 * c2) * a ** 4 / 24
                                         + (61 - 58 * t2 + t2 * t2 + 600 * c2 - 330 * _EP2) * a ** 6 / 720))
    return x, y


# ───────────────────────── 단순화 ─────────────────────────
ND = 5   # 좌표 소수 자리(≈1 m)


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
    out = _dp(out, tol) if tol else out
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


# ───────────────────────── shp·dbf 읽기 ─────────────────────────
def read_dbf(path: Path, enc="cp949"):
    b = path.read_bytes()
    n = struct.unpack("<I", b[4:8])[0]
    hlen, rlen = struct.unpack("<HH", b[8:12])
    fields, pos = [], 32
    while b[pos] != 0x0D:
        name = b[pos:pos + 11].split(b"\x00")[0].decode("ascii", "ignore")
        fields.append((name, chr(b[pos + 11]), b[pos + 16]))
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


def _parse_shape(c, xf=None):
    st = struct.unpack("<i", c[:4])[0]
    if st == 0:
        return None
    if st in (1, 11, 21):
        x, y = struct.unpack("<2d", c[4:20])
        if xf:
            x, y = xf(x, y)
        return {"type": "Point", "coordinates": [x, y]}
    if st in (3, 13, 23, 5, 15, 25):
        npart, npt = struct.unpack("<2i", c[36:44])
        parts = list(struct.unpack(f"<{npart}i", c[44:44 + 4 * npart])) + [npt]
        o = 44 + 4 * npart
        xy = struct.unpack(f"<{2 * npt}d", c[o:o + 16 * npt])
        pts = [(xy[2 * k], xy[2 * k + 1]) for k in range(npt)]
        rings = [pts[parts[k]:parts[k + 1]] for k in range(npart)]
        if st in (3, 13, 23):
            if xf:
                rings = [[xf(*p) for p in r] for r in rings]
            return ({"type": "LineString", "coordinates": rings[0]} if npart == 1
                    else {"type": "MultiLineString", "coordinates": rings})
        polys = []      # 시계방향 = 바깥 고리, 반시계 = 구멍 (원 좌표에서 판정)
        for r in rings:
            if _ring_area(r) >= 0 or not polys:
                polys.append([r])
            else:
                polys[-1].append(r)
        if xf:
            polys = [[[xf(*p) for p in r] for r in poly] for poly in polys]
        return ({"type": "Polygon", "coordinates": polys[0]} if len(polys) == 1
                else {"type": "MultiPolygon", "coordinates": polys})
    return None


def read_shp(path: Path, bbox=None, xf=None):
    """bbox=(xmin,ymin,xmax,ymax) 를 주면 원 좌표계 기준 외곽이 겹치는 것만 읽는다.
    돌려주는 값: [(레코드 번호, 도형)]"""
    out = []
    with open(path, "rb") as f:
        f.seek(100)
        idx = 0
        while True:
            h = f.read(8)
            if len(h) < 8:
                break
            _, clen = struct.unpack(">ii", h)
            c = f.read(clen * 2)
            i, idx = idx, idx + 1
            if bbox:
                st = struct.unpack("<i", c[:4])[0]
                if st not in (1, 11, 21) and st != 0:
                    x0, y0, x1, y1 = struct.unpack("<4d", c[4:36])
                    if x1 < bbox[0] or x0 > bbox[2] or y1 < bbox[1] or y0 > bbox[3]:
                        continue
            g = _parse_shape(c, xf)
            if g:
                out.append((i, g))
    return out


def shp_features(folder: Path, layer: str, keep: list[str], tol: float, filt=None):
    shp = find_suffix(folder, f"{layer}.shp")
    dbf = find_suffix(folder, f"{layer}.dbf")
    rows = read_dbf(dbf)
    feats = []
    for i, g in read_shp(shp):
        r = rows[i] if i < len(rows) else None
        if r is None or (filt and not filt(r)):
            continue
        g = simp_geom(g, tol)
        if g is None:
            continue
        props = {k: r.get(k) for k in keep if r.get(k) not in (None, "")}
        feats.append({"type": "Feature", "properties": props, "geometry": g})
    return feats


# ───────────────────────── 점-다각형 ─────────────────────────
def _in_ring(x, y, ring):
    ins = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi + 1e-300) + xi:
            ins = not ins
        j = i
    return ins


def point_in_geom(lon, lat, g) -> bool:
    polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"] if g["type"] == "MultiPolygon" else []
    for poly in polys:
        if poly and _in_ring(lon, lat, poly[0]) and not any(_in_ring(lon, lat, h) for h in poly[1:]):
            return True
    return False


def geom_bbox(g):
    xs, ys = [], []

    def walk(c):
        if isinstance(c[0], (int, float)):
            xs.append(c[0]); ys.append(c[1])
        else:
            for k in c:
                walk(k)
    walk(g["coordinates"])
    return min(xs), min(ys), max(xs), max(ys)
