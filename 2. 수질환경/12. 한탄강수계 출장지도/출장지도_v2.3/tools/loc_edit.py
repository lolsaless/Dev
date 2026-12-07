# -*- coding: utf-8 -*-
"""조사지점 이름·위치 수정 파일: 설정/지점_위치수정.csv

측정망 지점목록(원본)은 고치지 않고, 이 파일의 값을 지도에 덮어쓴다.
열: 원래 지점명, 구분, 새 지점명, 위도, 경도, 수정일, 메모
 - 원래 지점명·구분: 설정/조사지점.csv 의 지점명·구분 (찾는 열쇠)
 - 새 지점명: 비우면 이름은 그대로
 - 위도·경도: 비우면 위치는 그대로 (둘 다 있어야 적용)
쓰는 곳: tools/build_points.py(빌드 때 적용), tools/서버.py(화면에서 [설정에 저장])"""
from __future__ import annotations

import shutil
from datetime import datetime

import common as C

PATH = C.APP / "설정" / "지점_위치수정.csv"
COLS = ["원래 지점명", "구분", "새 지점명", "위도", "경도", "수정일", "메모"]
LAT, LON = (33.0, 39.0), (124.0, 132.0)     # 한국 범위 밖 값은 받지 않음


def load() -> dict:
    """{(원래 지점명, 구분): row}"""
    if not PATH.exists():
        return {}
    return {(C.nfc(r["원래 지점명"]).strip(), C.nfc(r["구분"]).strip()): r for r in C.read_csv(PATH) if r.get("원래 지점명")}


def check(rows: list[dict]) -> list[str]:
    errs = []
    for r in rows:
        la, lo = C.fnum(r.get("위도")), C.fnum(r.get("경도"))
        if (la is None) != (lo is None):
            errs.append(f"{r.get('원래 지점명')}: 위도·경도는 둘 다 넣어야 합니다")
        elif la is not None and not (LAT[0] <= la <= LAT[1] and LON[0] <= lo <= LON[1]):
            errs.append(f"{r.get('원래 지점명')}: 한국 범위 밖 좌표({la}, {lo})")
    return errs


def save(rows: list[dict]) -> str:
    """기존 파일은 설정/_백업/ 에 시각을 붙여 남기고 새로 쓴다. 반환: 백업 경로(없으면 '')"""
    bak = ""
    if PATH.exists():
        d = PATH.parent / "_백업"
        d.mkdir(exist_ok=True)
        bak = str(d / f"지점_위치수정_{datetime.now():%Y%m%d_%H%M%S}.csv")
        shutil.copy2(PATH, bak)
    C.write_csv(PATH, [{k: r.get(k, "") for k in COLS} for r in rows], COLS)
    return bak


# ── 새 지점 추가: 설정/조사지점.csv 끝에 줄을 더한다(화면 '위치·이름 → 새 지점') ──
POINTS = C.APP / "설정" / "조사지점.csv"
POINT_COLS = ["순번", "수계", "중권역", "하천", "구분", "지점명", "지점코드", "비고", "주소"]
KINDS = ("물환경", "추가지점")     # 물환경 = 측정망 지점명과 같으면 측정값이 자동으로 붙음


def add_points(adds: list[dict]) -> tuple[list[str], str]:
    """반환: (오류 목록, 백업 경로). 오류가 있으면 아무것도 쓰지 않는다."""
    if not adds:
        return [], ""
    rows = C.read_csv(POINTS)
    have = {(C.nfc(r["지점명"]), C.nfc(r["구분"])) for r in rows}
    errs = []
    for a in adds:
        n, k = C.nfc((a.get("지점명") or "").strip()), C.nfc((a.get("구분") or "").strip())
        if not n:
            errs.append("이름이 빈 새 지점이 있습니다")
        if k not in KINDS:
            errs.append(f"{n}: 구분은 {', '.join(KINDS)} 중 하나")
        if (n, k) in have:
            errs.append(f"{n}: 이미 있는 지점입니다")
        if not (a.get("하천") or "").strip():
            errs.append(f"{n}: 하천을 정하세요")
        have.add((n, k))
    if errs:
        return errs, ""
    d = POINTS.parent / "_백업"
    d.mkdir(exist_ok=True)
    bak = str(d / f"조사지점_{datetime.now():%Y%m%d_%H%M%S}.csv")
    shutil.copy2(POINTS, bak)
    nxt = max([int(r["순번"]) for r in rows if str(r.get("순번", "")).isdigit()] or [0]) + 1
    for i, a in enumerate(adds):
        rows.append({"순번": nxt + i, "수계": a.get("수계", ""), "중권역": a.get("중권역", ""), "하천": a["하천"].strip(),
                     "구분": a["구분"].strip(), "지점명": a["지점명"].strip(), "지점코드": "",
                     "비고": a.get("비고") or "화면에서 추가", "주소": a.get("주소", "")})
    C.write_csv(POINTS, rows, POINT_COLS)
    return [], bak
