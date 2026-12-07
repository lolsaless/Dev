# -*- coding: utf-8 -*-
"""1단계: 다른 폴더의 원본 자료를 출장지도 폴더(01_자료)로 복사·추출한다.

실행:  python tools/1_자료가져오기.py            (출장지도_v2.2 폴더에서)
      python tools/1_자료가져오기.py --no-river  (실폭하천 추출 건너뛰기, 1~2분 절약)

- 원본 경로는 설정/설정.json 의 "자료_원본" 에 적혀 있다. 원본은 읽기만 한다.
- 같은 이름 파일이 01_자료 에 있으면 01_자료/_백업/날짜시각/ 에 옮겨 둔 뒤 새로 쓴다(되돌리기 가능).
- 원본이 없는 항목은 건너뛰고 [건너뜀] 으로 알린다(다른 PC 에서도 2단계는 01_자료 만으로 동작).
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
import time
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C          # noqa: E402
import scope as S           # noqa: E402

STAMP = datetime.now().strftime("%Y%m%d_%H%M%S")
LOG: list[str] = []


def say(msg):
    print(msg, flush=True)
    LOG.append(msg)


def src_path(cfg, key) -> Path | None:
    v = cfg["자료_원본"].get(key)
    if not v:
        return None
    p = Path(v)
    if not p.is_absolute():
        p = (C.CFG_DIR / p).resolve()
    # 맥 NFD 이름 대응
    if not p.exists() and p.parent.exists():
        try:
            p = C.find(p.parent, p.name)
        except FileNotFoundError:
            pass
    return p if p.exists() else None


def backup(dst: Path):
    if dst.exists():
        b = C.SRC / "_백업" / STAMP / dst.relative_to(C.SRC)
        b.parent.mkdir(parents=True, exist_ok=True)
        shutil.move(str(dst), str(b))


def copy_file(cfg, key, dst: Path):
    p = src_path(cfg, key)
    if not p:
        say(f"  [건너뜀] {key}: 원본 없음 ({cfg['자료_원본'].get(key)})")
        return False
    dst.parent.mkdir(parents=True, exist_ok=True)
    if dst.exists() and dst.read_bytes() == p.read_bytes():
        say(f"  같음  {dst.relative_to(C.ROOT)}")
        return True
    backup(dst)
    shutil.copy2(p, dst)
    say(f"  복사  {dst.relative_to(C.ROOT)}  ← {p.name} ({dst.stat().st_size / 1e6:.1f} MB)")
    return True


def copy_wq(cfg):
    """물환경 측정망: 지점목록 전체 + 대상 중권역 측정자료"""
    say("[물환경 측정망]")
    copy_file(cfg, "물환경_지점목록", C.SRC / "물환경측정망" / "지점목록.csv")
    p = src_path(cfg, "물환경_측정자료")
    if not p:
        say("  [건너뜀] 물환경_측정자료: 원본 없음")
        return
    want = {S._mb_norm(m["이름"]) for m in cfg["중권역"]}
    rows = [r for r in C.read_csv(p) if S._mb_norm(r.get("중권역")) in want]
    dst = C.SRC / "물환경측정망" / "측정자료_대상중권역.csv"
    backup(dst)
    C.write_csv(dst, rows)
    n = len({r["지점코드"] for r in rows})
    say(f"  추출  {dst.relative_to(C.ROOT)}: {len(rows):,}행, {n}지점 "
        f"({min(r["검사일"] for r in rows if r.get("검사일"))} ~ {max(r["검사일"] for r in rows)})")


def copy_tms(cfg):
    say("[하천 수질자동측정망(하천 TMS)]")
    copy_file(cfg, "하천TMS_자료", C.SRC / "하천TMS" / "수질자동측정망_data.csv")
    copy_file(cfg, "하천TMS_위치", C.SRC / "하천TMS" / "수질자동측정망_location_result.csv")
    say("[하수·폐수 처리시설 TMS]")
    for key, name in [("처리시설TMS_자료", "하수폐수측정망_data.csv"),
                      ("처리시설TMS_위치", "하수폐수측정망_location.csv"),
                      ("처리시설TMS_시설정보", "하수폐수측정망_location_facility.csv"),
                      ("처리시설TMS_연결정보", "site_link_coords.csv"),
                      ("처리시설TMS_코드", "site_list_2024Q1.csv"),
                      ("위치확정", "위치확정.csv"),
                      ("한탄강_수계설정", "site_basin.csv")]:
        copy_file(cfg, key, C.SRC / "처리시설" / name)


def copy_sriver(cfg):
    say("[소하천망(SRiver)]")
    for v in cfg["자료_원본"].get("소하천망_폴더", []):
        p = Path(v)
        if not p.exists():
            say(f"  [건너뜀] {v}: 없음")
            continue
        dst = C.SRC / "KRF" / C.nfc(p.name)
        if dst.exists():
            say(f"  있음  {dst.relative_to(C.ROOT)}")
            continue
        shutil.copytree(p, dst)
        say(f"  복사  {dst.relative_to(C.ROOT)} ({len(list(dst.iterdir()))}개 파일)")


def survey_boxes(cfg, loc: S.Locator):
    """중권역별 조사지점·처리시설 범위(경위도) + 여유"""
    pts = {}
    wq = {r["지점명"]: r for r in C.read_csv(C.SRC / "물환경측정망" / "지점목록.csv")}
    tms = {r["지점"]: r for r in C.read_csv(C.SRC / "하천TMS" / "수질자동측정망_location_result.csv")}
    for r in C.load_points_config():
        src = wq.get(r["지점명"]) if r["구분"] == "물환경" else tms.get(r["지점명"])
        if not src:
            continue
        lat, lon = C.fnum(src.get("위도")), C.fnum(src.get("경도"))
        if lat and lon:
            pts.setdefault(S._mb_norm(r["중권역"]), []).append((lat, lon))
    plants = C.read_csv(C.SRC / "처리시설" / "하수폐수측정망_location.csv")
    want = {S._mb_norm(m["이름"]) for m in cfg["중권역"]}
    for r in plants:
        lat, lon = C.fnum(r.get("위도")), C.fnum(r.get("경도"))
        if lat and lon:
            mb = loc.midbasin(lat, lon, r["사업소"])[0]
            if mb in want and mb in pts:
                pts[mb].append((lat, lon))
    m = float(cfg.get("실폭하천_여유_km", 3.0))
    boxes = {}
    for mb, ps in pts.items():
        la = [p[0] for p in ps]
        lo = [p[1] for p in ps]
        dla, dlo = m / 111.0, m / 88.0
        boxes[mb] = (min(lo) - dlo, min(la) - dla, max(lo) + dlo, max(la) + dla)
    return boxes


def extract_rivers(cfg, boxes):
    say("[실폭하천 면지도 추출]")
    shp = src_path(cfg, "실폭하천_shp")
    if not shp:
        say("  [건너뜀] 실폭하천_shp 원본 없음")
        return
    # 경위도 상자 → UTM-K 상자(모서리 4점 + 변 중간점)
    def to_tm_box(b):
        xs, ys = [], []
        for lo in (b[0], (b[0] + b[2]) / 2, b[2]):
            for la in (b[1], (b[1] + b[3]) / 2, b[3]):
                x, y = C.lonlat_to_utmk(lo, la)
                xs.append(x); ys.append(y)
        return min(xs), min(ys), max(xs), max(ys)
    tm_boxes = {mb: to_tm_box(b) for mb, b in boxes.items()}
    allbox = (min(b[0] for b in tm_boxes.values()), min(b[1] for b in tm_boxes.values()),
              max(b[2] for b in tm_boxes.values()), max(b[3] for b in tm_boxes.values()))
    t0 = time.time()
    rows = C.read_dbf(shp.with_suffix(".dbf")) if shp.with_suffix(".dbf").exists() else []
    feats = []
    for i, g in C.read_shp(shp, bbox=allbox):
        x0, y0, x1, y1 = C.geom_bbox(g)
        hit = [mb for mb, b in tm_boxes.items() if not (x1 < b[0] or x0 > b[2] or y1 < b[1] or y0 > b[3])]
        if not hit:
            continue

        def xf_ring(r):
            return [[round(v, 6) for v in C.utmk_to_lonlat(x, y)] for x, y in r]
        if g["type"] == "Polygon":
            geom = {"type": "Polygon", "coordinates": [xf_ring(r) for r in g["coordinates"]]}
        else:
            geom = {"type": "MultiPolygon", "coordinates": [[xf_ring(r) for r in p] for p in g["coordinates"]]}
        props = {"UFID": (rows[i] or {}).get("UFID", "") if i < len(rows) else "", "중권역범위": ",".join(hit)}
        feats.append({"type": "Feature", "properties": props, "geometry": geom})
    dst = C.SRC / "하천면지도" / "실폭하천_조사권역.geojson"
    backup(dst)
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps({"type": "FeatureCollection", "features": feats}, ensure_ascii=False,
                              separators=(",", ":")), encoding="utf-8")
    area = {"type": "FeatureCollection", "features": [
        {"type": "Feature", "properties": {"중권역": mb},
         "geometry": {"type": "Polygon", "coordinates": [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]]}}
        for mb, b in boxes.items()]}
    (C.SRC / "하천면지도" / "실폭하천_조사권역_범위.geojson").write_text(
        json.dumps(area, ensure_ascii=False), encoding="utf-8")
    say(f"  추출  {dst.relative_to(C.ROOT)}: 면 {len(feats):,}개, {dst.stat().st_size / 1e6:.1f} MB "
        f"({time.time() - t0:.0f}초, 원본 좌표계 UTM-K → 경위도)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-river", action="store_true", help="실폭하천 추출 건너뛰기")
    args = ap.parse_args()
    cfg = C.load_config()
    C.SRC.mkdir(exist_ok=True)
    copy_wq(cfg)
    copy_tms(cfg)
    copy_sriver(cfg)
    if not args.no_river:
        loc = S.Locator(cfg)
        boxes = survey_boxes(cfg, loc)
        for mb, b in boxes.items():
            say(f"  범위 {mb}: 경도 {b[0]:.3f}~{b[2]:.3f}, 위도 {b[1]:.3f}~{b[3]:.3f}")
        extract_rivers(cfg, boxes)
    log = C.SRC / "가져오기_기록.md"
    old = log.read_text(encoding="utf-8") if log.exists() else "# 01_자료 가져오기 기록\n"
    log.write_text(old + f"\n## {STAMP}\n```\n" + "\n".join(LOG) + "\n```\n", encoding="utf-8")
    print(f"\n완료. 기록: {log.relative_to(C.ROOT)}")


if __name__ == "__main__":
    main()
