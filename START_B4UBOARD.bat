@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>&1
if not errorlevel 1 (
    py -3 server.py
    if errorlevel 1 pause
    exit /b
)
where python >nul 2>&1
if not errorlevel 1 (
    python server.py
    if errorlevel 1 pause
    exit /b
)
echo Install Python 3.10 or newer and run START_B4UBOARD.bat again.
pause
