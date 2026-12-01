@echo off
setlocal
cd /d "%~dp0"
title SGA - Redefinir senha

call scripts\verificar-node.bat
if errorlevel 1 goto fim

node --disable-warning=ExperimentalWarning scripts\redefinir-senha.mjs

:fim
set "CODIGO=%errorlevel%"
echo.
pause
exit /b %CODIGO%
