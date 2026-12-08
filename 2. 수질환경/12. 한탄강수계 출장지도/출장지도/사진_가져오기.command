#!/bin/bash
# 맥에서 더블클릭: 사진 폴더의 사진을 읽어 지도에 반영한다. 끝나면 지도 화면을 새로 고친다(F5).
cd "$(dirname "$0")" || exit 1
python3 tools/사진.py
read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"
