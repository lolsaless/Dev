# -*- coding: utf-8 -*-
"""빌드 결과 자동 점검. 실행: python 시험/점검_시험.py  (출장지도 폴더에서, 2_지도만들기.py 다음에)

확인하는 것
 1. HTML 에 외부 스크립트·스타일 링크가 없다(행정망 오프라인).
 2. HTML 에 VWorld 키가 들어 있지 않다(--embed-key 로 만든 경우는 경고만).
 3. 설정/조사지점.csv 의 지점 수 = 지도 자료의 지점 수, 지점명이 모두 같다.
 4. 좌표 변환(UTM-K ↔ 경위도)이 1 cm 안에서 되돌아온다.
 5. 처리시설 부하 = 농도 × 방류량 ÷ 1000 관계가 맞다(최근 12개월, 허용오차 15%).
 6. 흐름선: 같은 하천 지점이 모두 선에 들어 있고, 선의 시작·끝이 첫(상류)·끝(하류) 지점에서 300 m 안이다.
"""
import json
import re
import sys
from pathlib import Path

sys.dont_write_bytecode = True
APP = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(APP / "tools"))
import common as C  # noqa: E402

fails, warns = [], []
html = (APP / "한탄강수계_출장지도.html").read_text(encoding="utf-8")

# 1. 외부 링크
ext = re.findall(r'<(?:script|link)[^>]+(?:src|href)\s*=\s*["\']https?://', html)
(fails if ext else []).append(f"외부 스크립트/스타일 {len(ext)}개")

# 2. 키
if re.search(r'"vworldKey"\s*:\s*"[A-Za-z0-9-]{20,}"', html):
    warns.append("HTML 에 VWorld 키가 들어 있음 → 외부 공유 금지")

# 3. 지점 대조
m = re.search(r"const DATA=(\{.*?\});</script>", html, re.S)
data = json.loads(m.group(1))
cfg = C.read_csv(APP / "설정" / "조사지점.csv")
names_cfg = [C.nfc(r["지점명"]) for r in cfg]
names_map = [C.nfc(p["n"]) for p in data["points"]]
if len(names_cfg) != len(names_map):
    fails.append(f"지점 수 다름: 설정 {len(names_cfg)} / 지도 {len(names_map)}")
miss = sorted(set(names_cfg) - set(names_map))
if miss:
    fails.append("지도에 없는 지점: " + ", ".join(miss))
nolat = [p["n"] for p in data["points"] if p.get("lat") is None]
if nolat:
    warns.append("위치 없는 지점(확인 필요): " + ", ".join(nolat))

# 4. 좌표 변환 왕복
for lon, lat in [(127.0, 38.0), (126.7, 37.6), (127.6, 37.8)]:
    x, y = C.lonlat_to_utmk(lon, lat)
    lo2, la2 = C.utmk_to_lonlat(x, y)
    if abs(lo2 - lon) > 1e-7 or abs(la2 - lat) > 1e-7:
        fails.append(f"좌표 왕복 오차: {lon},{lat} → {lo2},{la2}")

# 5. 부하 관계 (Q, TOC 부하, cTOC 농도) — 날짜별 합산이라 평균끼리는 근사이므로 15% 안을 정상으로 본다
period = data["meta"]["periods"][0]
bad = []
for p in data["plants"]:
    v = (p.get("L") or {}).get(period)
    if not v or not v[0] or not v[5]:
        continue
    q, load, conc = v[0], v[1], v[5]
    est = conc * q / 1000
    if load and abs(est - load) / load > 0.15:
        bad.append(f"{p['n']}(부하 {load:.1f}, 농도×유량 {est:.1f})")
if bad:
    warns.append(f"부하·농도·유량이 15% 넘게 어긋난 시설 {len(bad)}곳(일별 변동 탓일 수 있음): " + "; ".join(bad[:5]))

# 6. 흐름선
pid = {p["id"]: p for p in data["points"]}
for f in data["flows"]:
    same = [p["id"] for p in data["points"] if p.get("stream") == f["s"] and p.get("lat") is not None]
    if sorted(same) != sorted(f["pts"]):
        fails.append(f"흐름선 '{f['s']}': 빠진 지점 {set(same) - set(f['pts'])}")
    if len(f["pts"]) < 2:
        continue        # 지류: 지점에서 합류점까지 긋는 선
    a, b = pid[f["pts"][0]], pid[f["pts"][-1]]
    for nm, p, q in (("시작", a, f["l"][0]), ("끝", b, f["l"][-1])):
        d = C.km(p["lat"], p["lon"], q[0], q[1])
        if d > 0.3:
            warns.append(f"흐름선 '{f['s']}' {nm}이 지점 '{p['n']}'에서 {d * 1000:.0f} m 떨어짐(하천에 붙인 위치 차이)")

# 8) API 키가 HTML 에 들어가지 않았는지(.env 의 실제 값으로 확인)
sys.path.insert(0, str(C.APP / "tools"))
import envfile  # noqa: E402
for k in envfile.NAMES:
    v = envfile.read(k)
    if v and len(v) >= 8 and v in html:
        fails.append(f"{k} 값이 HTML 안에 들어 있음(공유 금지)")

# 9) 흐름선이 모두 KRF 로 그려졌는지(아니면 KRF 자료·하천 이름 확인)
for f in data["flows"]:
    if f["how"] != "KRF":
        warns.append(f"흐름선 '{f['s']}' 이 KRF 가 아닌 하천 면으로 그려짐 → 설정.json 'KRF_하천명' 또는 KRF 자료 확인")

# 10) 화면 부품: js·css 파일이 모두 HTML 에 들어갔는지
for f in sorted((C.APP / "소스" / "js").glob("*.js")) + sorted((C.APP / "소스" / "css").glob("*.css")):
    if f"===== {f.parent.name}/{C.nfc(f.name)} =====" not in html:
        fails.append(f"부품이 HTML 에 없음: 소스/{f.parent.name}/{C.nfc(f.name)}")

print("점검 결과")
for f in fails:
    print("  [실패]", f)
for w in warns:
    print("  [확인]", w)
print(f"  지점 {len(names_map)} · 하천TMS {len(data['tms'])} · 처리시설 {len(data['plants'])} · 흐름선 {len(data['flows'])}")
print("통과" if not fails else "실패 있음")
sys.exit(1 if fails else 0)
