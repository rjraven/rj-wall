@echo off
setlocal
title RJ's Wall - Step 2: Supabase database
cd /d "%~dp0"

echo ==============================================================
echo   STEP 2 of 5: SUPABASE (the database)
echo   This links the wall to your free Supabase project, creates
echo   the posts table, security rules, live feed, photo bucket and
echo   3 sample posts, and saves the PUBLIC keys to .env.local.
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

echo   ALREADY HAVE THE rj-wall PROJECT? ^(e.g. running this again^)
echo   Skip the browser steps - just press any key below.
echo.
echo   --- First time only: do this in your browser ---
echo   1. In Chrome, open https://supabase.com/dashboard
echo      ^(sign in with GitHub if asked^).
echo   2. Click "New project".
echo        Name:     rj-wall
echo        Database password: click "Generate a password" and save it in
echo                  your password manager. You may need it once below.
echo        Region:   Southeast Asia ^(Singapore^)
echo        Plan:     Free
echo   3. Click "Create new project" and wait until it says it is ready
echo      ^(about 2 minutes^).
echo.
echo   When the project is ready, come back to this window.
echo.
pause

echo.
echo   --- Supabase login ---
echo   If you are not logged in yet, a LOGIN LINK appears below.
echo   Open it in Chrome ^(or ask Claude to open it^), click "Authorize",
echo   then COPY the short code it shows and PASTE it here
echo   ^(right-click in this window pastes^), then press Enter.
echo.
call node scripts\supabase-setup.mjs
if errorlevel 1 goto fail_setup

echo.
echo ==============================================================
echo   SUPABASE DONE. The database is ready and .env.local is saved.
echo   ^(.env.local is private - it is never uploaded to GitHub.^)
echo   Next: double-click 3-run-local.bat to try the wall,
echo         or 4-publish.bat to put it online.
echo ==============================================================
echo.
pause
exit /b 0

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%APPDATA%\npm"
exit /b 0

:fail_npm
echo [X] "npm install" failed. Check your internet and try again.
goto stop
:fail_setup
echo.
echo     Nothing is broken. Fix the step above and run 2-supabase.bat again.
goto stop

:stop
echo.
pause
exit /b 1
