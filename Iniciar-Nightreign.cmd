@echo off
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Iniciar-Nightreign.ps1" %*
if errorlevel 1 (
    echo.
    echo O Nightreign Relic Optimizer nao conseguiu iniciar.
    pause
    exit /b 1
)
