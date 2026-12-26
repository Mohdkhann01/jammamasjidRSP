@echo off
setlocal
pushd "%~dp0" || exit /b 1
title Sunni Jama Masjid - Ruaza Saifan Patti
echo Sunni Jama Masjid ^| Masjid and Madrasa Accounts
echo.
where node.exe >nul 2>nul
if errorlevel 1 goto :node
where npm.cmd >nul 2>nul
if errorlevel 1 goto :node
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=14?0:1)"
if errorlevel 1 goto :node
if not exist "frontend\package.json" goto :folders
if not exist "backend\package.json" goto :folders

if not exist "backend\.env" (
  copy /Y "backend\.env.example" "backend\.env" >nul
  if errorlevel 1 goto :failed
  echo Created backend\.env for local MongoDB.
  echo If upgrading or using Atlas, put the correct database settings in backend\.env now.
  echo For local MongoDB, start the MongoDB service and continue.
  pause
)
if not exist "backend\node_modules\express\package.json" (
  call npm.cmd --prefix backend ci
  if errorlevel 1 goto :failed
)
if not exist "frontend\node_modules\.bin\vite.cmd" (
  call npm.cmd --prefix frontend ci --include=dev
  if errorlevel 1 goto :failed
)

echo Checking MongoDB connection...
call npm.cmd --prefix backend run db:check
if errorlevel 1 goto :failed
echo Setting up the admin account...
call npm.cmd --prefix backend run setup
if errorlevel 1 goto :failed
echo Building the React frontend...
call npm.cmd --prefix frontend run build
if errorlevel 1 goto :failed
echo Open the URL printed by the server and keep this window open.
call npm.cmd --prefix backend start
if errorlevel 1 goto :failed
popd
exit /b 0

:node
echo Install Node.js 24 LTS with npm and reopen the launcher.
goto :failed
:folders
echo Extract the entire ZIP first. Keep frontend and backend beside this launcher.
:failed
echo Review README.md and backend\.env. No password is preconfigured.
pause
popd
exit /b 1
