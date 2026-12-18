@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
title 공문추출기 회귀 시험
echo ==============================================
echo   공문추출기 회귀 시험 - 시험\회귀폴더.txt 의 공문을 모두 읽어
echo   기준 결과(시험\기준결과)와 칸 단위로 비교합니다.
echo   규칙을 고친 뒤 빌드하고 이 파일을 실행하세요.
echo ==============================================
set "PY="
py -3 -c "import sys" >nul 2>nul
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  python -c "import sys" >nul 2>nul
  if not errorlevel 1 set "PY=python"
)
if not defined PY (
  echo [오류] Python 이 없어 실행할 수 없습니다.
  pause
  exit /b 1
)
%PY% tools\node_실행.py 시험\전체_회귀.js %*
set "ERR=%ERRORLEVEL%"
echo.
if "%ERR%"=="0" (echo 결과: 모두 통과) else (echo 결과: 차이 있음 - 위 '다름' 줄을 확인하세요. 의도한 변경이면 "회귀시험_windows.bat --저장 이름" 으로 기준을 새로 저장)
pause
exit /b %ERR%
