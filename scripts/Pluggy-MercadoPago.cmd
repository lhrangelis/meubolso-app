@echo off
setlocal
title MeuBolso - Pluggy - Mercado Pago
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -STA -File "%~dp0pluggy-poc.ps1"
set "result=%errorlevel%"
pause
exit /b %result%
