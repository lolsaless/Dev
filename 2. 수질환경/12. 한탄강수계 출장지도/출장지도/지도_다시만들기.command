#!/bin/bash
# 맥에서 더블클릭: 지도를 다시 만들고 점검한다. 원본을 다시 복사하려면 먼저 python3 tools/1_자료가져오기.py
cd "$(dirname "$0")" || exit 1
python3 tools/2_지도만들기.py && python3 tools/사진.py && python3 시험/점검_시험.py
read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"
