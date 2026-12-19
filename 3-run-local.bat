@echo off
setlocal
title RJ's Wall - Step 3: Run on this computer
cd /d "%~dp0"

echo ==============================================================
echo   STEP 3 of 5: RUN THE WALL ON THIS COMPUTER
echo ==============================================================
echo.

call :refresh_path
where node >nul 2>&1
if errorlevel 1 (
  echo [X] Node.js is not installed. Please run 1-setup.bat first.
  goto stop
)
if not exist "node_modules\" (
  echo Installing the project first ^(npm install^)...
  call npm install || goto fail_npm
)
findstr /b /c:"NEXT_PUBLIC_SUPABASE_URL=https" .env.local >nul 2>&1
if errorlevel 1 (
  echo [!] .env.local is missing the Supabase settings, so posts will not save.
  echo     Run 2-supabase.bat first. Starting anyway so you can see the page...
  echo.
)

echo [1/2] Running the tests...
call npm test
if errorlevel 1 (
  echo.
  echo [X] Some tests failed. Read the red lines above.
  goto stop
)
echo       OK - all tests passed.
echo.

echo [2/2] Starting the wall at http://localhost:3000
echo       Your browser will open in a few seconds.
echo       To stop it: click this window and press Ctrl + C, then Y.
echo.
start "" cmd /c "timeout /t 7 /nobreak >nul & start "" http://localhost:3000"
call npm run dev

echo.
echo The wall has stopped.
pause
exit /b 0

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%APPDATA%\npm"
exit /b 0

:fail_npm
echo [X] "npm install" failed. Check your internet and try again.
goto stop

:stop
echo.
pause
exit /b 1
