# -*- coding: utf-8 -*-
"""2단계: 01_자료 → 02_지도자료(표·가벼운 도형) + 한탄강수계_출장지도.html (한 파일, 인터넷 없이 열림)

실행:  python tools/2_지도만들기.py              (출장지도 폴더에서. 표준 라이브러리만 사용)
      python tools/2_지도만들기.py --embed-key  (.env 의 VWORLD_KEY 를 HTML 에 넣음. 이 HTML 은 외부 공유 금지)

입력: ../01_자료 (1단계가 복사해 둔 것, 고치지 않음), 설정/조사지점.csv, 설정/설정.json
출력: 02_지도자료/*.csv·*.geojson, 한탄강수계_출장지도.html, 02_지도자료/빌드_점검.md
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C          # noqa: E402
import scope as S           # noqa: E402
import flow as F            # noqa: E402
import addr as A            # noqa: E402
from build_base import *                           # noqa: E402,F403  HTML_OUT·WARN·warn·상수
from build_points import build_points, build_tms_layer   # noqa: E402
from build_plants import build_plants              # noqa: E402
from build_layers import build_mb_areas, build_sriver, build_rivers, build_sigungu   # noqa: E402
from build_html import assemble, read_env_key      # noqa: E402

# 이 파일은 순서만 정한다: 지점 → 측정소 → 처리시설 → 바탕 도형 → 흐름선 → 표 저장 → HTML 조립 → 점검 보고
# 각 단계의 내용은 build_*.py, flow.py 에 있다.


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--embed-key", action="store_true", help=".env 의 VWORLD_KEY 를 HTML 에 넣기(공유 금지)")
    args = ap.parse_args()
    cfg = C.load_config()
    loc = S.Locator(cfg)
    points, tmsm, wq_last = build_points(cfg, loc)
    tms = build_tms_layer(cfg, loc, tmsm)
    plants, periods, y1, last_plant = build_plants(cfg, loc)
    A.apply(points + tms, warn)       # 좌표 → 정확한 주소(설정/주소_좌표.csv 에 보관)
    areas = build_mb_areas()
    krf_mbs = {a["mb"] for a in areas}
    flows = F.build(points, krf_mbs, warn, {k: v for k, v in cfg.get("KRF_하천명", {}).items() if not k.startswith("_")},
                    {b for g in cfg.get("하천_묶음", []) for b in g.get("지류", [])})
    sriver = build_sriver()
    rivers, area = build_rivers()
    sigungu = build_sigungu()

    C.OUT.mkdir(exist_ok=True)
    C.write_csv(C.OUT / "조사지점_확인표.csv",
                [{"순번": i + 1, "수계": p["sys"], "중권역(설정)": p["mb"], "측정망 중권역": p.get("mbOff", ""), "구분": p["kind"],
                  "지점명": p["n"], "지점코드": p.get("code", ""), "조사기관": p.get("org", ""), "주소": p.get("addr", ""),
                  "좌표 지번주소": (p.get("ax") or {}).get("j", ""), "좌표 도로명주소": (p.get("ax") or {}).get("r", ""),
                  "위도": p.get("lat"), "경도": p.get("lon"),
                  "최근 측정일": (p["rec"][-1][0] if p.get("rec") else (p.get("tm") or {}).get("last", "")),
                  "비고": p.get("note", "")} for i, p in enumerate(points)])
    C.write_csv(C.OUT / "처리시설_조사권역.csv",
                [{"사업장": p["n"], "구분": p["t"], "시군": p["sg"], "중권역": p["mb"], "중권역 근거": p["how"],
                  "확인 필요": "예" if p["check"] else "", "시설용량(m3/일)": p["cap"], "처리공법": p["proc"],
                  "가동개시": p["start"], "TMS코드": p["code"], "주소": p["addr"], "위도": p["lat"], "경도": p["lon"],
                  "좌표 출처": p["xy"],
                  "최근12개월 방류량(m3/일)": (p["L"].get("최근 12개월") or [None])[0],
                  "최근12개월 TOC(kg/일)": (p["L"].get("최근 12개월") or [None, None])[1],
                  "마지막 자료일": p["last"]} for p in plants])
    C.write_csv(C.OUT / "하천TMS_조사권역.csv",
                [{"측정소": t["n"], "중권역": t["mb"], "중권역 근거": t["how"], "주소": t["addr"], "위도": t["lat"],
                  "경도": t["lon"], "자료 시작": (t["tm"] or {}).get("first", ""), "자료 끝": (t["tm"] or {}).get("last", "")}
                 for t in tms])

    key = read_env_key() if args.embed_key else ""
    if args.embed_key and not key:
        warn(".env 에 VWORLD_KEY 가 없어 키 없이 만들었습니다")
    data = {
        "meta": {"built": datetime.now().strftime("%Y-%m-%d %H:%M"), "title": cfg.get("제목", ""), "org": cfg.get("기관", ""),
                 "vworldKey": key, "periods": periods, "recentFrom": y1, "wqLast": wq_last, "plantLast": last_plant,
                 "wqItems": WQ_ITEMS, "loadItems": LOAD_ITEMS, "warn": WARN,
                 "start": cfg.get("출발지") or None},
        "mbs": cfg["중권역"], "tabs": [g for g in cfg.get("하천_묶음", []) if "이름" in g],
        "points": points, "tms": tms, "plants": plants, "flows": flows, "areas": areas,
        "sriver": sriver, "rivers": rivers, "riverArea": area, "sigungu": sigungu,
    }
    html = assemble(data)
    HTML_OUT.write_text(html, encoding="utf-8")
    (C.OUT / "지도자료.json").write_text(json.dumps({k: v for k, v in data.items() if k not in ("rivers",)},
                                                    ensure_ascii=False), encoding="utf-8")

    sizes = {k: len(json.dumps(v, ensure_ascii=False, separators=(",", ":"))) / 1e6 for k, v in data.items()}
    rep = [f"# 빌드 점검 ({data['meta']['built']})", "",
           f"- 조사지점 {len(points)}개 (지도에 위치 있음 {sum(1 for p in points if p.get('lat'))}개)",
           f"- 하천 수질자동측정소(조사 권역) {len(tms)}곳: {', '.join(t['n'] for t in tms)}",
           f"- 처리시설 TMS(조사 권역) {len(plants)}곳 — 중권역별 " +
           ", ".join(f"{m['이름']} {sum(1 for p in plants if p['mb'] == m['이름'])}" for m in cfg['중권역']),
           f"- 흐름선 {len(flows)}개: " + ", ".join(f"{f['s']}({f['how']}, {len(f['pts'])}지점)" for f in flows),
           f"- 중권역 경계(KRF 집수구역 합침): " + (", ".join(a["mb"] for a in areas) or "없음") +
           f" / 없음: " + ", ".join(m["이름"] for m in cfg["중권역"] if m["이름"] not in krf_mbs),
           f"- 소하천 {len(sriver)}",
           f"- 실폭하천 면 {len(rivers)}개",
           f"- 물환경 측정값 마지막 날짜 {wq_last}, 처리시설 TMS 마지막 날짜 {last_plant}",
           f"- HTML {HTML_OUT.stat().st_size / 1e6:.1f} MB (자료별: " + ", ".join(f"{k} {v:.1f}" for k, v in sizes.items() if v > 0.05) + " MB)",
           "", "## 확인할 점", ""] + [f"- {w}" for w in WARN]
    (C.OUT / "빌드_점검.md").write_text("\n".join(rep) + "\n", encoding="utf-8")
    print("\n".join(rep))
    print(f"\n→ {HTML_OUT.name}")


if __name__ == "__main__":
    main()
