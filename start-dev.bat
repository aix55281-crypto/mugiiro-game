@echo off
cd /d "%~dp0"
netstat -ano | findstr ":3000 " | findstr "LISTENING" >nul 2>&1
if %errorlevel%==0 (
  echo Dev server is already running at http://localhost:3000/
  start "" "http://localhost:3000/"
  exit /b 0
)
start "" cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:3000/"
npm run dev
