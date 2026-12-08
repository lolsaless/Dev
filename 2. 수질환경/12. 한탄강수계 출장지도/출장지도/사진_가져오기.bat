@echo off
chcp 65001 >nul
cd /d "%~dp0"
python tools\사진.py
pause
