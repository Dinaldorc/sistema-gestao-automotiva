@echo off
setlocal
cd /d "%~dp0"
title SGA - Instalacao

if not exist "scripts\verificar-node.bat" (
  echo Extraia o arquivo ZIP inteiro antes de instalar.
  goto erro
)
call scripts\verificar-node.bat
if errorlevel 1 goto erro

set "NODE_ENV="
set "NODE_OPTIONS=--disable-warning=ExperimentalWarning"
set "NEXT_TELEMETRY_DISABLED=1"

echo.
echo [1/2] Baixando os componentes. Pode levar alguns minutos...
call npm ci --include=dev --no-audit --no-fund
if errorlevel 1 goto falhou

echo.
echo [2/2] Preparando o sistema...
call npm run build
if errorlevel 1 goto falhou

echo.
echo ============================================================
echo  Instalacao concluida! Para usar, abra o arquivo iniciar.bat
echo ============================================================
echo.
pause
exit /b 0

:falhou
echo.
echo A instalacao falhou. Confira se:
echo   - o computador esta conectado a internet;
echo   - a janela do sistema (iniciar.bat) esta fechada.
echo Depois, execute o instalar.bat de novo. Seus dados nao sao afetados.

:erro
echo.
pause
exit /b 1
