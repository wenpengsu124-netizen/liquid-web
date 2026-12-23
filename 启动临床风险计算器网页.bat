@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting 48-hour ICU Mortality Risk Calculator at http://127.0.0.1:8000 ...
python -m uvicorn app:app --host 127.0.0.1 --port 8000
pause
