@echo off
setlocal
title RJ's Wall - Step 4: Publish (first time)
cd /d "%~dp0"

echo ==============================================================
echo   STEP 4 of 5: PUBLISH (first time)
echo   Tests + build, secret scan, PUBLIC GitHub repo, then Vercel.
echo ==============================================================
echo.

call :refresh_path
for %%t in (node git gh vercel) do (
  where %%t >nul 2>&1 || (
    echo [X] "%%t" is not installed yet. Please run 1-setup.bat first.
    goto stop
  )
)
gh auth status >nul 2>&1
if errorlevel 1 (
  echo [X] You are not logged in to GitHub. Please run 1-setup.bat first.
  goto stop
)
findstr /b /c:"NEXT_PUBLIC_SUPABASE_URL=https" .env.local >nul 2>&1
if errorlevel 1 (
  echo [X] .env.local has no Supabase settings yet. Please run 2-supabase.bat first.
  goto stop
)
if not exist "node_modules\" (
  echo Installing the project first ^(npm install^)...
  call npm install || goto fail_npm
)

REM ---------- 1. tests + build ----------
echo [1/7] Running tests...
call npm test
if errorlevel 1 goto fail_test
echo       OK - tests passed.
echo.
echo [2/7] Building the site (npm run build)...
call npm run build
if errorlevel 1 goto fail_build
echo       OK - build passed.
echo.

REM ---------- 2. git commit, with a secret scan first ----------
echo [3/7] Saving the code with Git...
if not exist ".git\" (
  git init -b main >nul
  echo       Created a new Git repository.
)
git config user.email >nul 2>&1
if errorlevel 1 call :set_git_identity
git add -A
call node scripts\secret-scan.mjs
if errorlevel 1 goto fail_secrets
git diff --cached --quiet
if not errorlevel 1 goto nothing_to_commit
set "COMMIT_MSG=RJ's Wall: initial version"
git rev-parse --verify HEAD >nul 2>&1
if not errorlevel 1 set "COMMIT_MSG=Update publish scripts"
git commit -m "%COMMIT_MSG%"
if errorlevel 1 goto fail_commit
goto commit_done
:nothing_to_commit
echo       Nothing new to save - already committed.
:commit_done
echo.

REM ---------- 3. GitHub (public) ----------
REM Big uploads (screenshots) can fail with HTTP 401 unless Git sends them in one piece.
git config http.postBuffer 524288000
gh auth setup-git >nul 2>&1
echo [4/7] Putting the code on GitHub (public repo "rj-wall")...
git remote get-url origin >nul 2>&1
if not errorlevel 1 goto push_existing
gh repo view rj-wall >nul 2>&1
if not errorlevel 1 goto add_remote_existing
gh repo create rj-wall --public --source=. --remote=origin --push
if not errorlevel 1 goto github_done
REM The repo may have been created even if the upload failed. Try again.
gh repo view rj-wall >nul 2>&1
if errorlevel 1 goto fail_github
echo       The repo was created. Trying the upload again...
git remote get-url origin >nul 2>&1
if errorlevel 1 goto add_remote_existing
goto push_existing

:add_remote_existing
echo       The repo already exists on GitHub. Connecting to it...
for /f "usebackq delims=" %%u in (`gh repo view rj-wall --json url -q .url`) do git remote add origin "%%u.git"

:push_existing
git push -u origin main
if not errorlevel 1 goto github_done
echo       First upload try failed. Trying once more...
timeout /t 3 /nobreak >nul
git push -u origin main
if errorlevel 1 goto fail_push

:github_done
for /f "usebackq delims=" %%v in (`gh repo view --json visibility -q .visibility`) do set "VIS=%%v"
if /i not "%VIS%"=="PUBLIC" (
  echo       Making the repo public...
  gh repo edit --visibility public --accept-visibility-change-consequences
)
echo       OK - code is on GitHub ^(visibility: PUBLIC^).
echo.

REM ---------- 4. Vercel ----------
echo [5/7] Linking to Vercel...
call vercel whoami >nul 2>&1
if errorlevel 1 (
  echo       You are not logged in to Vercel. Your browser will open - please approve.
  call vercel login || goto fail_vercel_login
)
REM "vercel link" can rewrite .env.local - keep a private copy of the Supabase lines.
copy /y .env.local .env.backup.local >nul
call vercel link --yes --project rj-wall
if errorlevel 1 goto fail_vercel

echo [6/7] Giving Vercel the two PUBLIC Supabase settings...
call node scripts\vercel-env.mjs
if errorlevel 1 goto fail_vercel

echo       Connecting Vercel to GitHub so future pushes deploy by themselves...
call vercel git connect --yes
if errorlevel 1 (
  echo.
  echo       [!] Auto-deploy from GitHub is not connected yet. That is OK -
  echo           5-update.bat deploys for you anyway.
  echo.
)

echo [7/7] Deploying to PRODUCTION...
call node scripts\deploy.mjs --open --readme
if errorlevel 1 goto fail_vercel

REM Save the live link in README.md + LINKS.txt on GitHub too (scanned first).
git add README.md LINKS.txt >nul 2>&1
git diff --cached --quiet
if not errorlevel 1 goto all_done
call node scripts\secret-scan.mjs
if errorlevel 1 goto fail_secrets
git commit -m "Add live links" >nul
git push >nul 2>&1

:all_done
echo.
echo ==============================================================
echo   ALL DONE. Your wall is online.
echo   The two links are shown above and saved in LINKS.txt.
echo   After any change, double-click 5-update.bat.
echo ==============================================================
echo.
pause
exit /b 0

REM ================= helpers and friendly errors =================

:set_git_identity
REM Use your GitHub name and private no-reply email for commits.
for /f "usebackq delims=" %%l in (`gh api user --jq .login`) do set "GH_LOGIN=%%l"
for /f "usebackq delims=" %%i in (`gh api user --jq .id`) do set "GH_ID=%%i"
git config user.name "%GH_LOGIN%"
git config user.email "%GH_ID%+%GH_LOGIN%@users.noreply.github.com"
echo       Git will sign commits as %GH_LOGIN%.
exit /b 0

:refresh_path
for /f "usebackq delims=" %%p in (`powershell -NoProfile -Command "[Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')"`) do set "PATH=%%p"
set "PATH=%PATH%;%ProgramFiles%\nodejs;%ProgramFiles%\Git\cmd;%ProgramFiles%\GitHub CLI;%APPDATA%\npm"
exit /b 0

:fail_npm
echo [X] "npm install" failed. Check your internet and try again.
goto stop
:fail_test
echo.
echo [X] Tests failed, so I did NOT publish. Read the red lines above.
goto stop
:fail_build
echo.
echo [X] The build failed, so I did NOT publish. Read the error above.
goto stop
:fail_secrets
echo.
echo [X] STOPPED: the secret scan found something that looks like a key or password.
echo     Nothing was uploaded. Remove it from the files listed above, then run this again.
git reset -q
goto stop
:fail_commit
echo.
echo [X] Git could not save the code. Read the message above.
goto stop
:fail_github
echo.
echo [X] Could not create the GitHub repo "rj-wall". Read the message above.
echo     Running this file again is safe.
goto stop
:fail_push
echo.
echo [X] Could not upload the code to GitHub. Read the message above.
echo     Tip: run 1-setup.bat once more ^(it re-checks the GitHub login^), then run this again.
goto stop
:fail_vercel_login
echo.
echo [X] Vercel login did not finish. Run this file again and approve in the browser.
goto stop
:fail_vercel
echo.
echo [X] Vercel step failed. Read the message above, then run this file again.
echo     ^(Running it again is safe - it skips steps that are already done.^)
goto stop

:stop
echo.
pause
exit /b 1
