@echo off
setlocal
cd /d "%~dp0"
title SGA - Backup

call scripts\verificar-node.bat
if errorlevel 1 goto fim

node --disable-warning=ExperimentalWarning scripts\backup.mjs %*

:fim
set "CODIGO=%errorlevel%"
echo.
pause
exit /b %CODIGO%
