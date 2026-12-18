#!/bin/bash
# 공문추출기 회귀 시험 (Mac) — 더블클릭. 시험/회귀폴더.txt 의 경로를 Mac 경로로 바꿔 쓰세요.
cd "$(dirname "$0")"
python3 tools/node_실행.py 시험/전체_회귀.js "$@"
echo
read -n 1 -s -r -p "아무 키나 누르면 닫힙니다"
