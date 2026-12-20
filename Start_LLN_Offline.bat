@echo off
setlocal EnableExtensions EnableDelayedExpansion

title LLN Offline Launcher
cd /d "%~dp0"

rem Find a working Python 3 command: py -3, then py, then python.
set "PY="
py -3 -c "import sys; raise SystemExit(0 if sys.version_info[0] == 3 else 1)" >nul 2>&1
if not errorlevel 1 set "PY=py -3"
if not defined PY (
  py -c "import sys; raise SystemExit(0 if sys.version_info[0] == 3 else 1)" >nul 2>&1
  if not errorlevel 1 set "PY=py"
)
if not defined PY (
  python -c "import sys; raise SystemExit(0 if sys.version_info[0] == 3 else 1)" >nul 2>&1
  if not errorlevel 1 set "PY=python"
)
if not defined PY goto :no_python

rem Pick a free TCP port on 127.0.0.1.
set "PORT="
for /f "delims=" %%P in ('%PY% -c "import socket; s = socket.socket(); s.bind(('127.0.0.1', 0)); print(s.getsockname()[1]); s.close()"') do set "PORT=%%P"
for /f "delims=0123456789" %%A in ("!PORT!") do set "PORT="
if not defined PORT goto :no_port

set "URL=http://127.0.0.1:!PORT!/index.html"
echo Starting LLN Offline server on !URL! ...

rem Start the server in its own minimized window so it stays alive while the app is in use.
start "LLN Offline Server" /min %PY% -m http.server !PORT! --bind 127.0.0.1

rem Wait for the server to answer on 127.0.0.1 before opening the browser.
set "READY="
set /a "TRIES=0"
:wait_loop
if defined READY goto :ready
set /a "TRIES+=1"
if !TRIES! GTR 60 goto :not_ready
%PY% -c "import urllib.request; r = urllib.request.urlopen('http://127.0.0.1:!PORT!/index.html', timeout=1); raise SystemExit(0 if r.status == 200 else 1)" >nul 2>&1
if not errorlevel 1 (
  set "READY=1"
  goto :ready
)
%PY% -c "import time; time.sleep(0.25)" >nul 2>&1
goto :wait_loop

:ready
start "" "!URL!"
echo.
echo LLN Offline is running at !URL!
echo.
echo Keep the "LLN Offline Server" window open while you use the app.
echo To stop the server, close that window or press Ctrl+C in it.
echo.
pause
endlocal
exit /b 0

:no_python
echo.
echo ERROR: Python 3 was not found on this computer.
echo Install Python 3 from https://www.python.org/downloads/
echo During setup, tick "Add python.exe to PATH".
echo Then run this launcher again.
echo.
pause
endlocal
exit /b 1

:no_port
echo.
echo ERROR: Could not find a free local port on 127.0.0.1.
echo Try again, or check your network settings.
echo.
pause
endlocal
exit /b 1

:not_ready
echo.
echo ERROR: The local server did not start in time.
echo Check the "LLN Offline Server" window for details.
echo Close that window if it is still open, then run this launcher again.
echo.
pause
endlocal
exit /b 1
