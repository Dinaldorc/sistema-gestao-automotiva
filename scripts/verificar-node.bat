@echo off
rem Chamado pelos outros .bat. Confere se da para rodar o sistema.
chcp 65001 >nul

if not exist "package.json" (
  echo.
  echo Extraia o arquivo ZIP inteiro antes de usar o sistema:
  echo botao direito no ZIP, "Extrair tudo".
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo O Node.js nao esta instalado neste computador.
  echo Baixe a versao LTS em https://nodejs.org, instale e tente de novo.
  exit /b 1
)

node scripts\verificar-node.cjs
exit /b %errorlevel%
