@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 출장지도를 엽니다. 도로 경로·API 키·위치 저장을 쓰는 동안 이 창을 닫지 마세요.
python tools\서버.py
if errorlevel 1 ( echo 실행하지 못했습니다. 파이썬 설치를 확인하세요. & pause )
