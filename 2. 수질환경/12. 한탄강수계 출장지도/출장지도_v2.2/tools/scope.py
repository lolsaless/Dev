# -*- coding: utf-8 -*-
"""조사지점 위치 찾기와 '어느 중권역에 속하나' 판정 (자료가져오기·지도만들기 공통)

중권역 판정 순서 (앞에서 정해지면 끝)
  1. 사용자 확인값: 01_자료/처리시설/site_basin.csv 의 midbasin_auto (한탄강 연구에서 직접 확인한 39곳)
  2. KRF 3.0 집수구역(임진강상류·한탄강·임진강하류) 안에 있으면 그 중권역
  3. 소하천망(SRiver) 집수구역 안에 있으면 그 폴더의 중권역
  4. 둘 다 아니면 가장 가까운 물환경 측정망 하천 지점의 중권역 → '추정'(확인 필요)
"""
from __future__ import annotations

import re

import common as C

WQ_KINDS = ("하천수", "산단하천", "도시관류")


def _mb_norm(s: str) -> str:
    return re.sub(r"\s+", "", C.nfc(s or ""))


class Locator:
    def __init__(self, cfg: dict):
        self.cfg = cfg
        self.code2mb = {m["코드"]: m["이름"] for m in cfg["중권역"]}
        self.polys = []          # (중권역, 근거, geom, bbox)
        krf = C.SRC / "KRF"
        for d in sorted(krf.iterdir()) if krf.exists() else []:
            if not d.is_dir():
                continue
            name = C.nfc(d.name)
            m = re.search(r"_(\d{4})", name)
            if name.startswith("KRF"):
                for _, g, r in self._read(d, "CATCHMENT"):
                    mb = self.code2mb.get(m.group(1) if m else "", "") or _mb_norm(r.get("MB_NM"))  # 폴더 코드 우선(한강잠실 파일의 MB_NM 이 한강서울로 되어 있음)
                    self.polys.append((mb, "KRF 집수구역", g, C.geom_bbox(g), 0))
            elif name.startswith("SRiver") and m:
                mb = self.code2mb.get(m.group(1), "")
                for _, g, r in self._read(d, "Catchment"):
                    self.polys.append((mb, "소하천 집수구역", g, C.geom_bbox(g), 1))
        self.polys.sort(key=lambda p: p[4])
        self.wq = []
        p = C.SRC / "물환경측정망" / "지점목록.csv"
        if p.exists():
            for r in C.read_csv(p):
                lat, lon = C.fnum(r.get("위도")), C.fnum(r.get("경도"))
                if lat and lon and r.get("구분") in WQ_KINDS:
                    self.wq.append((r["지점명"], _mb_norm(r.get("중권역")), lat, lon))
        self.user = {}
        p = C.SRC / "처리시설" / "site_basin.csv"
        if p.exists():
            for r in C.read_csv(p):
                if r.get("midbasin_auto"):
                    self.user[r["site"]] = _mb_norm(r["midbasin_auto"])

    @staticmethod
    def _read(folder, layer):
        try:
            shp = C.find_suffix(folder, f"{layer}.shp")
            dbf = C.find_suffix(folder, f"{layer}.dbf")
        except FileNotFoundError:
            return []
        rows = C.read_dbf(dbf)
        return [(i, g, rows[i] or {}) for i, g in C.read_shp(shp) if i < len(rows)]

    def nearest_wq(self, lat, lon):
        best = min(self.wq, key=lambda w: C.km(lat, lon, w[2], w[3]), default=None)
        return (best, C.km(lat, lon, best[2], best[3])) if best else (None, None)

    def spatial(self, lat, lon):
        """위치만으로 판정 → (중권역, 근거, 확인필요 여부)"""
        for mb, how, g, bb, _ in self.polys:
            if bb[0] <= lon <= bb[2] and bb[1] <= lat <= bb[3] and C.point_in_geom(lon, lat, g):
                return mb, how, False
        w, d = self.nearest_wq(lat, lon)
        if w:
            return w[1], f"추정: 가장 가까운 측정망 지점 {w[0]}({d:.1f} km)", True
        return "", "판정 불가", True

    def midbasin(self, lat, lon, site: str | None = None):
        """→ (중권역, 근거, 확인필요 여부). 사용자 확인값이 있으면 그것을 쓰되,
        위치 판정과 다르면 확인필요로 표시한다(값은 고치지 않음)."""
        sp = self.spatial(lat, lon)
        if site and site in self.user:
            u = self.user[site]
            if sp[0] and sp[0] != u:
                return u, f"site_basin.csv 값(위치로는 {sp[0]}: {sp[1]})", True
            return u, "사용자 확인(site_basin.csv)", False
        return sp
