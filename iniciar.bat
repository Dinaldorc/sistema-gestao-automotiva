@echo off
setlocal
cd /d "%~dp0"
title SGA - Sistema de Gestao Automotiva

call scripts\verificar-node.bat
if errorlevel 1 goto erro

set "NEXT_TELEMETRY_DISABLED=1"
node scripts\iniciar.mjs
if errorlevel 1 goto erro
exit /b 0

:erro
echo.
pause
exit /b 1
