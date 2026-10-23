@echo off
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":8080 .*LISTENING"') do taskkill /F /PID %%p >nul 2>&1
echo Server stopped.
timeout /t 2 >nul
