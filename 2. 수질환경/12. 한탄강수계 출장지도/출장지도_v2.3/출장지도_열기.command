#!/bin/bash
# 맥에서 더블클릭: 출장지도를 로컬 서버로 연다(카카오 도로 경로 사용 가능). 창을 닫으면 서버도 끝난다.
cd "$(dirname "$0")" || exit 1
python3 tools/서버.py
