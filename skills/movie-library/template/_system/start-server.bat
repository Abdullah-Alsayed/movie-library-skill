@echo off
cd /d "%~dp0"
title Movies server
rem stop any older copy that is still holding port 8080
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8080 .*LISTENING"') do taskkill /F /PID %%p >nul 2>&1
rem open the browser 2 seconds later, once the server is up
start "" /min cmd /c timeout /t 2 /nobreak ^>nul ^& start http://localhost:8080/MoviesApp.html
node serve.mjs
pause
