@echo off
setlocal
title RJ's Wall - Step 1: Setup
cd /d "%~dp0"

echo ==============================================================
echo   STEP 1 of 4: SETUP
echo   This checks your tools, installs what is missing,
echo   logs you in to GitHub and Vercel, and installs the project.
echo ==============================================================
echo.

call :refresh_path

REM ---------- winget (needed to install Node, Git, GitHub CLI) ----------
where winget >nul 2>&1
if errorlevel 1 (
  set "NEED_WINGET=1"
) else (
  set "NEED_WINGET=0"
)

REM ---------- Node.js ----------
echo [1/6] Checking Node.js...
where node >nul 2>&1
if errorlevel 1 goto install_node
for /f "tokens=1 delims=v." %%a in ('node -v') do set "NODE_MAJOR=%%a"
if %NODE_MAJOR% LSS 20 (
  echo       Your Node.js is too old ^(version %NODE_MAJOR%^). Installing the LTS version...
  goto install_node
)
echo       OK - Node.js found.
goto check_git

:install_node
if "%NEED_WINGET%"=="1" goto no_winget
echo       Installing Node.js LTS with winget. This can take a few minutes...
echo       ^(Installing means you accept the tool's license.^)
winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
call :refresh_path
where node >nul 2>&1
if errorlevel 1 goto fail_node
echo       OK - Node.js installed.

:check_git
echo [2/6] Checking Git...
where git >nul 2>&1
if not errorlevel 1 (
  echo       OK - Git found.
  goto check_gh
)
if "%NEED_WINGET%"=="1" goto no_winget
echo       Installing Git with winget...
winget install -e --id Git.Git --accept-source-agreements --accept-package-agreements
call :refresh_path
where git >nul 2>&1
if errorlevel 1 goto fail_git
echo       OK - Git installed.

:check_gh
echo [3/6] Checking GitHub CLI (gh)...
where gh >nul 2>&1
if not errorlevel 1 (
  echo       OK - GitHub CLI found.
  goto check_vercel
)
if "%NEED_WINGET%"=="1" goto no_winget
echo       Installing GitHub CLI with winget...
winget install -e --id GitHub.cli --accept-source-agreements --accept-package-agreements
call :refresh_path
where gh >nul 2>&1
if errorlevel 1 goto fail_gh
echo       OK - GitHub CLI installed.

:check_vercel
echo [4/6] Checking Vercel CLI...
where vercel >nul 2>&1
if not errorlevel 1 (
  echo       OK - Vercel CLI found.
  goto login_github
)
echo       Installing Vercel CLI with npm...
call npm install -g vercel
call :refresh_path
where vercel >nul 2>&1
if errorlevel 1 goto fail_vercel
echo       OK - Vercel CLI installed.

:login_github
echo.
echo [5/6] Logging in...
gh auth status >nul 2>&1
if not errorlevel 1 (
  echo       OK - You are already logged in to GitHub.
  goto setup_git
)
echo.
echo   --- GitHub login ---
echo   1. If it asks "Authenticate Git with your GitHub credentials?", press Enter.
echo   2. It will show a short code like ABCD-1234. Copy it.
echo   3. Press Enter. Your browser opens. Paste the code and click Authorize.
echo.
gh auth login --hostname github.com --git-protocol https --web
gh auth status >nul 2>&1
if errorlevel 1 goto fail_gh_login
echo       OK - GitHub login done.

:setup_git
gh auth setup-git >nul 2>&1

call vercel whoami >nul 2>&1
if not errorlevel 1 (
  echo       OK - You are already logged in to Vercel.
  goto npm_install
)
echo.
echo   --- Vercel login ---
echo   Your browser will open. Log in and click to approve, then come back here.
echo.
call vercel login
call vercel whoami >nul 2>&1
if errorlevel 1 goto fail_vercel_login
echo       OK - Vercel login done.

:npm_install
echo.
echo [6/6] Installing the project (npm install)...
call npm install
if errorlevel 1 goto fail_npm

echo.
echo ==============================================================
echo   SETUP DONE.
echo   Next: double-click 2-supabase.bat to set up the database.
echo   Then 3-run-local.bat to try it, and 4-publish.bat to put it online.
echo ==============================================================
echo.
pause
exit /b 0

REM ================= helpers and friendly errors =================

:refresh_path
REM Re-read PATH so newly installed tools work without restarting Windows.
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%APPDATA%\npm"
exit /b 0

:no_winget
echo.
echo [X] "winget" was not found, so I cannot install tools for you.
echo     Please install these yourself, then run 1-setup.bat again:
echo       Node.js LTS : https://nodejs.org
echo       Git         : https://git-scm.com/download/win
echo       GitHub CLI  : https://cli.github.com
goto stop

:fail_node
echo.
echo [X] Node.js did not install. Close this window, restart your PC, and run 1-setup.bat again.
echo     Or install it yourself from https://nodejs.org (choose LTS).
goto stop

:fail_git
echo.
echo [X] Git did not install. Close this window and run 1-setup.bat again.
echo     Or install it yourself from https://git-scm.com/download/win
goto stop

:fail_gh
echo.
echo [X] GitHub CLI did not install. Close this window and run 1-setup.bat again.
echo     Or install it yourself from https://cli.github.com
goto stop

:fail_vercel
echo.
echo [X] Vercel CLI did not install. Check your internet, then run 1-setup.bat again.
goto stop

:fail_gh_login
echo.
echo [X] GitHub login did not finish. Run 1-setup.bat again and approve in the browser.
goto stop

:fail_vercel_login
echo.
echo [X] Vercel login did not finish. Run 1-setup.bat again and approve in the browser.
goto stop

:fail_npm
echo.
echo [X] "npm install" failed. Check your internet, then run 1-setup.bat again.
goto stop

:stop
echo.
echo Nothing is broken - just fix the step above and run this file again.
echo.
pause
exit /b 1
