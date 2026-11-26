@echo off
setlocal
if not exist "%~dp0Iniciar-Nightreign.ps1" (
    echo Iniciar-Nightreign.ps1 ausente. Extraia o ZIP inteiro e execute este arquivo na pasta extraida.
    pause
    exit /b 2
)

"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -ExecutionPolicy Bypass -File "%~dp0Iniciar-Nightreign.ps1" %*
set "nightreignExit=%errorlevel%"

echo.
if "%nightreignExit%"=="0" (
    echo O servidor do Nightreign foi encerrado.
) else (
    echo O Nightreign encerrou com o codigo %nightreignExit%. Copie a mensagem acima para informar o erro.
)
pause
exit /b %nightreignExit%
