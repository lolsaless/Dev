# -*- coding: utf-8 -*-
"""빌드 공통: 바꿀 수 있는 상수, 경고 모음(WARN), 반올림 도구. 다른 build_*.py 가 모두 가져다 쓴다.
전체 구조: 문서/부품설계도.md"""
from __future__ import annotations

import common as C

HTML_OUT = C.APP / "한탄강수계_출장지도.html"
SRC_UI = C.APP / "소스"

# 도형 단순화 허용오차(도). 0.00001도 ≈ 1 m
TOL_RIVER = 0.00003     # 실폭하천 면 ≈ 3 m
TOL_REACH = 0.00012     # KRF 구간 ≈ 12 m
TOL_SREACH = 0.00008    # 소하천 ≈ 8 m
TOL_CATCH = 0.0004      # 집수구역 ≈ 40 m
MIN_RIVER_M2 = 150      # 이보다 작은 하천 면 조각은 뺌

WQ_ITEMS = ["TOC", "BOD", "COD", "SS", "T-N", "T-P"]
TMS_ITEMS = {"TOC": "TOC", "총질소": "TN", "총인": "TP", "DO": "DO", "pH": "pH", "EC": "EC", "WT": "수온", "탁도": "탁도",
             "클로로필-a": "Chl-a"}
LOAD_ITEMS = ["TOC", "SS", "TN", "TP"]
PLANT_TYPE = {"sewage": "하수", "industry": "폐수(사업장)", "public_ww": "공공폐수", "waterworks": "정수"}

WARN: list[str] = []


def warn(s):
    WARN.append(s)


def r5(v):
    return None if v is None else round(v, 5)


def rnd(v, d=3):
    return None if v is None else round(v, d)
