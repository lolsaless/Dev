@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo [1/2] 지도 만들기 (01_자료 -^> 한탄강수계_출장지도.html)
python tools\2_지도만들기.py
if errorlevel 1 ( echo 실패했습니다. 위 메시지를 확인하세요. & pause & exit /b 1 )
python tools\사진.py
echo [2/2] 점검
python 시험\점검_시험.py
pause
