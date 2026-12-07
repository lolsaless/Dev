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
