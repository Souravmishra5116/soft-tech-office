@echo off
setlocal
set "PIDFILE=%~dp0server.pid"
if exist "%PIDFILE%" (
  set /p PID=<"%PIDFILE%"
  taskkill /PID %PID% /T /F >nul 2>&1
  del "%PIDFILE%" >nul 2>&1
)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":3001 " ^| findstr "LISTENING"') do (
  taskkill /PID %%a /F >nul 2>&1
)
echo Soft-Tech Office server stopped.
timeout /t 2 >nul
