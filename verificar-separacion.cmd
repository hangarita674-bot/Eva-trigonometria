@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Instala Node.js 24 LTS y vuelve a abrir este archivo.
  pause
  exit /b 1
)
if not exist "node_modules\vitest\vitest.mjs" (
  echo Instalando dependencias. Aun no selecciones material privado.
  call npm ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm run asistente:reservadas
if errorlevel 1 pause
