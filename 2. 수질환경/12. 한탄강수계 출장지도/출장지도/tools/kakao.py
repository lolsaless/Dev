# -*- coding: utf-8 -*-
"""카카오모빌리티 다중 경유지 길찾기 호출. 보내는 것은 좌표(경도·위도)뿐이다.
문서: https://developers.kakaomobility.com  (POST /v1/waypoints/directions, 머리글 Authorization: KakaoAK {REST 키})"""
from __future__ import annotations

import json
import urllib.error
import urllib.request

import envfile

URL = "https://apis-navi.kakaomobility.com/v1/waypoints/directions"
MAX_WAYPOINTS = 30                       # 카카오 한도(경유지). 출발·도착 포함 32곳
TEST_POINTS = [[127.0473, 37.7380], [127.1296, 37.5943]]   # 키 시험용: 의정부 → 구리(공공 좌표)


def route(points, priority="RECOMMEND", key=None) -> tuple[int, dict]:
    key = key or envfile.read("KAKAO_REST_KEY")
    if not key:
        return 400, {"error": "카카오 REST 키가 없습니다. 화면의 [API 키]에서 넣으세요."}
    if len(points or []) < 2:
        return 400, {"error": "지점이 2곳 이상 있어야 합니다."}
    if len(points) > MAX_WAYPOINTS + 2:
        return 400, {"error": f"한 번에 {MAX_WAYPOINTS + 2}곳까지 찾을 수 있습니다."}
    try:
        xy = [{"x": float(p[0]), "y": float(p[1])} for p in points]
    except (TypeError, ValueError, IndexError):
        return 400, {"error": "좌표 형식이 잘못되었습니다."}
    req = {"origin": xy[0], "destination": xy[-1], "waypoints": xy[1:-1], "priority": priority, "summary": False}
    r = urllib.request.Request(URL, data=json.dumps(req).encode("utf-8"), method="POST",
                               headers={"Authorization": "KakaoAK " + key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(r, timeout=20) as res:
            return 200, json.loads(res.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        msg = e.read().decode("utf-8", "replace")[:300].replace(key, envfile.mask(key))     # 오류 글에 키가 섞여 와도 가림
        hint = " (키가 맞는지, 카카오 개발자 콘솔에서 카카오모빌리티 길찾기 사용을 켰는지 확인)" if e.code in (401, 403) else ""
        return e.code, {"error": f"카카오 응답 {e.code}{hint}: {msg}"}
    except Exception as e:  # 인터넷 끊김·행정망 차단
        return 502, {"error": f"카카오에 연결하지 못했습니다(인터넷·행정망 차단 확인): {e}"}


def test(key=None) -> tuple[bool, str]:
    code, j = route(TEST_POINTS, key=key)
    if code == 200 and (j.get("routes") or [{}])[0].get("result_code") == 0:
        s = j["routes"][0]["summary"]
        return True, f"성공: 시험 경로 {s['distance'] / 1000:.1f} km, {round(s['duration'] / 60)}분"
    return False, j.get("error") or str((j.get("routes") or [{}])[0].get("result_msg", "실패"))
