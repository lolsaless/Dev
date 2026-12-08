# -*- coding: utf-8 -*-
"""조사지점 흐름선: 같은 하천의 지점을 상류 → 하류 순서로, 실제 물길을 따라 잇는다.

1) KRF 하천망이 있는 권역(임진강상류·임진강하류·한탄강)
   - 지점을 같은 이름의 KRF 구간(DC_RIV_NM = 하천)에 붙이고, 구간 끝 결절점 → 다음 구간 시작 결절점으로 내려가며 잇는다.
   - 순서는 하구까지 남은 물길 거리로 정한다(멀수록 상류). 가장 아래 지점은 하천 이름이 바뀌는 곳(합류점)까지 늘린다.
2) KRF 가 없는 권역(한강고양·한강잠실·한강서울·청평댐·의암댐)
   - 실폭하천 면(연속수치지형도)을 20 m 격자로 바꾸고, 물 칸은 싸게·땅 칸은 비싸게 하여 두 지점 사이 최소 비용 길을 찾는다.
   - 순서는 지점명 끝 번호(1 = 상류). 측정망 번호가 상류부터 매겨진다는 전제(지도에서 눈으로 확인 필요).
결과: [{"s": 하천, "how": "KRF"|"하천면", "pts": [지점id...], "l": [[lat,lon]...]}]
"""
from __future__ import annotations

import heapq
import json
import math
import re
from collections import defaultdict

import common as C

CELL = 20.0          # 격자 크기(m)
MARGIN = 1500.0      # 두 지점 둘레 여유(m)
LAND_COST = 25.0     # 땅 칸 비용(물 칸 = 1)
EXT_MAX_KM = 15.0    # 가장 아래 지점에서 합류점까지 늘릴 최대 길이
SIMP_M = 8.0         # 결과 선 단순화(m)


def _num(name):
    m = re.search(r"(\d+)\s*$", name)
    return int(m.group(1)) if m else 0


# ───────────────────────── KRF ─────────────────────────
def reach_name(row) -> str:
    """구간의 하천 이름. 파일마다 열 쓰임이 다르다(2026-12-07 확인):
    한탄강·임진강·한강고양·청평댐·의암댐 → RIV_NM='0', 이름은 DC_RIV_NM
    한강서울·한강잠실 → RIV_NM=이 하천, DC_RIV_NM=흘러드는 하천(예: 우이천 → 중랑천)"""
    rn = C.nfc(str(row.get("RIV_NM") or "")).strip()
    if rn and rn != "0":
        return rn
    return C.nfc(str(row.get("DC_RIV_NM") or "")).strip()


class KRF:
    def __init__(self):
        self.r = {}      # did → dict(n, i, o, xy[(x,y) m], ll[(lon,lat)], len)
        for d in sorted((C.SRC / "KRF").iterdir()):
            if not (d.is_dir() and C.nfc(d.name).startswith("KRF")):
                continue
            rows = C.read_dbf(C.find_suffix(d, "REACH.dbf"))
            for i, g in C.read_shp(C.find_suffix(d, "REACH.shp")):
                row = rows[i]
                if not row:
                    continue
                lines = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
                ll = [tuple(p) for l in lines for p in l]
                xy = [C.lonlat_to_utmk(x, y) for x, y in ll]
                L = sum(math.dist(a, b) for a, b in zip(xy, xy[1:]))
                self.r[str(row["RCH_DID"])] = {"n": reach_name(row), "i": str(row["INODE_DID"]),
                                               "o": str(row["ONODE_DID"]), "ll": ll, "xy": xy, "len": L}
        by_in = defaultdict(list)
        for k, v in self.r.items():
            by_in[v["i"]].append(k)
        for v in self.r.values():
            v["d"] = (by_in.get(v["o"]) or [None])[0]

    def snap(self, lon, lat, river):
        """가까운 구간 위치 (did, 정점 번호, 거리 m). 같은 하천 이름을 먼저, 없으면 아무 구간."""
        px, py = C.lonlat_to_utmk(lon, lat)
        best = None
        for pref in (True, False):
            for did, v in self.r.items():
                if pref and v["n"] != river:
                    continue
                for k, (x, y) in enumerate(v["xy"]):
                    d = math.hypot(x - px, y - py)
                    if best is None or d < best[2]:
                        best = (did, k, d)
            if best and best[2] < 1500:
                return best
        return best

    def to_outlet(self, did, k):
        v = self.r[did]
        rest = sum(math.dist(a, b) for a, b in zip(v["xy"][k:], v["xy"][k + 1:]))
        n, seen = v["d"], set()
        while n and n not in seen:
            seen.add(n)
            rest += self.r[n]["len"]
            n = self.r[n]["d"]
        return rest

    def path(self, a, b=None, river=None):
        """a(did,k) 에서 하류로. b 를 만나면 거기까지, b 가 없으면 하천 이름이 바뀌는 곳까지."""
        did, k = a[0], a[1]
        out, walked, seen = [], 0.0, set()
        while did and did not in seen:
            seen.add(did)
            v = self.r[did]
            if b and did == b[0] and b[1] >= k:
                out += v["ll"][k:b[1] + 1]
                return out, True
            seg = v["ll"][k:]
            out += seg
            walked += sum(math.dist(p, q) for p, q in zip(v["xy"][k:], v["xy"][k + 1:]))
            nxt = v["d"]
            if not nxt:
                break
            if b is None and (self.r[nxt]["n"] != river or walked > EXT_MAX_KM * 1000):
                out.append(self.r[nxt]["ll"][0])
                break
            did, k = nxt, 0
        return out, False


# ───────────────────────── 하천 면 격자 ─────────────────────────
class RiverGrid:
    def __init__(self):
        p = C.SRC / "하천면지도" / "실폭하천_조사권역.geojson"
        self.polys = []
        if not p.exists():
            return
        for ft in json.loads(p.read_text(encoding="utf-8"))["features"]:
            g = ft["geometry"]
            for poly in ([g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]):
                xs = [c[0] for c in poly[0]]
                ys = [c[1] for c in poly[0]]
                self.polys.append(((min(xs), min(ys), max(xs), max(ys)), poly))

    def path(self, a, b):
        """a, b = (lon, lat). 물길 우선 최소 비용 길 [(lon,lat)...]"""
        ax, ay = C.lonlat_to_utmk(*a)
        bx, by = C.lonlat_to_utmk(*b)
        x0, y0 = min(ax, bx) - MARGIN, min(ay, by) - MARGIN
        x1, y1 = max(ax, bx) + MARGIN, max(ay, by) + MARGIN
        W, H = int((x1 - x0) / CELL) + 1, int((y1 - y0) / CELL) + 1
        water = bytearray(W * H)
        lo0, la0 = C.utmk_to_lonlat(x0, y0)
        lo1, la1 = C.utmk_to_lonlat(x1, y1)
        for (bx0, by0, bx1, by1), poly in self.polys:
            if bx1 < lo0 - .01 or bx0 > lo1 + .01 or by1 < la0 - .01 or by0 > la1 + .01:
                continue
            rings = [[C.lonlat_to_utmk(x, y) for x, y in r] for r in poly]
            edges = [(p, q) for r in rings for p, q in zip(r, r[1:])]
            ry0 = max(0, int((min(e[0][1] for e in edges) - y0) / CELL))
            ry1 = min(H - 1, int((max(e[0][1] for e in edges) - y0) / CELL) + 1)
            for j in range(ry0, ry1 + 1):
                yc = y0 + (j + .5) * CELL
                xs = sorted(p[0] + (yc - p[1]) * (q[0] - p[0]) / (q[1] - p[1])
                            for p, q in edges if (p[1] <= yc) != (q[1] <= yc))
                for s, e in zip(xs[::2], xs[1::2]):
                    i0, i1 = max(0, int((s - x0) / CELL)), min(W - 1, int((e - x0) / CELL))
                    for i in range(i0, i1 + 1):
                        water[j * W + i] = 1
        src = int((ay - y0) / CELL) * W + int((ax - x0) / CELL)
        dst = int((by - y0) / CELL) * W + int((bx - x0) / CELL)
        dist = {src: 0.0}
        prev = {}
        pq = [(0.0, src)]
        nb = [(-1, 0, 1), (1, 0, 1), (0, -1, 1), (0, 1, 1), (-1, -1, 1.414), (1, -1, 1.414), (-1, 1, 1.414), (1, 1, 1.414)]
        while pq:
            d, u = heapq.heappop(pq)
            if u == dst:
                break
            if d > dist.get(u, 1e18):
                continue
            ui, uj = u % W, u // W
            for di, dj, s in nb:
                vi, vj = ui + di, uj + dj
                if 0 <= vi < W and 0 <= vj < H:
                    v = vj * W + vi
                    nd = d + s * (1.0 if water[v] else LAND_COST)
                    if nd < dist.get(v, 1e18):
                        dist[v] = nd
                        prev[v] = u
                        heapq.heappush(pq, (nd, v))
        if dst not in prev and dst != src:
            return [a, b], 0.0
        cells, u = [], dst
        while u != src:
            cells.append(u)
            u = prev[u]
        cells.append(src)
        cells.reverse()
        xy = [(ax, ay)] + [(x0 + (c % W + .5) * CELL, y0 + (c // W + .5) * CELL) for c in cells[1:-1]] + [(bx, by)]
        wet = sum(1 for c in cells if water[c]) / max(1, len(cells))
        xy = C._dp(xy, SIMP_M)
        return [C.utmk_to_lonlat(x, y) for x, y in xy], wet


# ───────────────────────── 묶기 ─────────────────────────
def build(points, krf_mbs, warn, alias=None, branches=()):
    """points: id, n, stream, mb, lat, lon. krf_mbs: KRF 가 있는 중권역 이름 집합
    branches: 지점이 하나뿐이어도 합류점까지 선을 그릴 지류 이름(설정 하천_묶음의 "지류")
    alias: 설정의 KRF 하천명 {'공릉천': '곡릉천'} — 조사지점 하천 이름과 KRF 이름이 다를 때"""
    alias = alias or {}
    by = defaultdict(list)
    for p in points:
        if p.get("lat") is not None and p.get("stream"):
            by[p["stream"]].append(p)
    krf = KRF() if krf_mbs else None
    grid = None
    out = []
    for s, ps in by.items():
        kn = alias.get(s, s)                       # KRF 에서 찾을 이름
        use_krf = krf and any(v["n"] == kn for v in krf.r.values())
        if use_krf:
            snaps = {p["id"]: krf.snap(p["lon"], p["lat"], kn) for p in ps}
            for p in ps:
                if snaps[p["id"]][2] > 300:
                    warn(f"흐름선 '{s}': 지점 '{p['n']}' 이 KRF 하천에서 {snaps[p['id']][2]:.0f} m 떨어져 있음(확인 필요)")
            ps = sorted(ps, key=lambda p: -krf.to_outlet(*snaps[p["id"]][:2]))
            line = []
            for a, b in zip(ps, ps[1:]):
                seg, ok = krf.path(snaps[a["id"]][:2], snaps[b["id"]][:2])
                if not ok:
                    warn(f"흐름선 '{s}': '{a['n']}' 에서 하류로 '{b['n']}' 에 닿지 않음(지류일 수 있음) → 직선으로 이음")
                    seg = [(a["lon"], a["lat"]), (b["lon"], b["lat"])]
                line += seg
            if len(ps) < 2:
                if s in branches:           # 지류: 지점에서 본류에 닿는 곳까지
                    ext, _ = krf.path(snaps[ps[0]["id"]][:2], None, kn)
                    if len(ext) > 1:
                        out.append({"s": s, "how": "KRF", "pts": [ps[0]["id"]], "l": _ll(ext), "ext": []})
                continue        # 그 밖에 지점이 하나뿐인 하천은 이을 것이 없음
            ext, _ = krf.path(snaps[ps[-1]["id"]][:2], None, kn)
            out.append({"s": s, "how": "KRF", "pts": [p["id"] for p in ps], "l": _ll(line), "ext": _ll(ext)})
        else:
            if len(ps) < 2:
                continue
            ps = sorted(ps, key=lambda p: _num(p["n"]))
            grid = grid or RiverGrid()
            line, wets = [], []
            for a, b in zip(ps, ps[1:]):
                seg, wet = grid.path((a["lon"], a["lat"]), (b["lon"], b["lat"]))
                wets.append(wet)
                line += seg
            if min(wets) < .5:
                warn(f"흐름선 '{s}': 일부 구간이 하천 면 밖을 지남(물 칸 {min(wets):.0%}) → 지도에서 확인 필요")
            out.append({"s": s, "how": "하천면", "pts": [p["id"] for p in ps],
                        "l": _ll(line)})
    return out


def _ll(line):
    """(lon,lat) 목록 → 8 m 단순화한 [[lat,lon]]"""
    if len(line) < 3:
        return [[round(y, 5), round(x, 5)] for x, y in line]
    xy = C._dp([C.lonlat_to_utmk(x, y) for x, y in line], SIMP_M)
    return [[round(la, 5), round(lo, 5)] for lo, la in (C.utmk_to_lonlat(x, y) for x, y in xy)]


# ───────────────────────── 집수구역 → 중권역 경계(합치기) ─────────────────────────
def dissolve(polys):
    """이웃 집수구역이 같은 경계선을 공유한다는 전제로, 두 번 나오는 변을 지워 바깥 경계만 남긴다.
    polys: [ring(외곽) [(x,y)...]]. 결과: 닫힌 고리 목록"""
    cnt = defaultdict(int)
    key = lambda p: (round(p[0], 6), round(p[1], 6))
    for ring in polys:
        for a, b in zip(ring, ring[1:]):
            ka, kb = key(a), key(b)
            if ka != kb:
                cnt[(ka, kb) if ka < kb else (kb, ka)] += 1
    nxt = defaultdict(list)
    for ring in polys:
        for a, b in zip(ring, ring[1:]):
            ka, kb = key(a), key(b)
            if ka != kb and cnt[(ka, kb) if ka < kb else (kb, ka)] == 1:
                nxt[ka].append(kb)
    rings = []
    while nxt:
        start = next(iter(nxt))
        ring, cur = [start], start
        while True:
            lst = nxt.get(cur)
            if not lst:
                break
            n = lst.pop()
            if not lst:
                del nxt[cur]
            ring.append(n)
            cur = n
            if n == start:
                break
        if len(ring) > 3:
            rings.append(ring)
    return rings
