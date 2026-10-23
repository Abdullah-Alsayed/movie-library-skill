' Double-click: starts the library server with NO black window, then opens the browser.
' To stop the server later, run stop-server.bat
Set sh = CreateObject("WScript.Shell")
dir = Left(WScript.ScriptFullName, InStrRev(WScript.ScriptFullName, "\"))
sh.CurrentDirectory = dir
' stop any older copy holding port 8080, then start a fresh hidden one
sh.Run "cmd /c for /f ""tokens=5"" %p in ('netstat -ano ^| findstr /r /c:"":8080 .*LISTENING""') do taskkill /F /PID %p", 0, True
sh.Run "node serve.mjs", 0, False
WScript.Sleep 2000
sh.Run "http://localhost:8080/MoviesApp.html"
