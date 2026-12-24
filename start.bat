@echo off
title CyberSentinel X - Command Centre
echo =================================================================
echo   CYBERSENTINEL X: MULTI-AGENT INTRUSION DETECTION & ADAPTIVE DEFENSE
echo =================================================================
echo Starting unified server at http://127.0.0.1:8000 ...

python run_system.py
if errorlevel 1 (
    echo.
    echo [INFO] Retrying with 'py' launcher...
    py run_system.py
)
pause
