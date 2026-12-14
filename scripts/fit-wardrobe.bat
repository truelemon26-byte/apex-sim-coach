@echo off
setlocal EnableDelayedExpansion
REM Pulls grok/apex-sim-coach-FIX, fits the wardrobe, copies the result to the Desktop.
REM If the repo is not on this PC, clones it to the Desktop first.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "BRANCH=grok/apex-sim-coach-FIX"
set "REPO=https://github.com/truelemon26-byte/apex-sim-coach.git"
set "DESKTOP=%USERPROFILE%\Desktop\apex-sim-coach-FIX"
set "CLONE=%USERPROFILE%\Desktop\apex-sim-coach"
if not exist "%BLENDER%" (
  echo Blender not found at:
  echo   %BLENDER%
  pause
  exit /b 1
)

set "ROOT="

REM 1. This bat is inside the repo (scripts\).
if exist "%~dp0..\scripts\fit-wardrobe.py" (
  set "ROOT=%~dp0.."
  goto :have
)

REM 2. Already cloned to the Desktop by a previous run.
if exist "%CLONE%\scripts\fit-wardrobe.py" (
  set "ROOT=%CLONE%"
  goto :have
)

REM 3. Search the usual places.
echo Looking for the repo ...
for %%P in ("%USERPROFILE%" "%USERPROFILE%\Desktop" "%USERPROFILE%\Documents" "%USERPROFILE%\source" "%USERPROFILE%\Dropbox" "C:\dev" "C:\src" "D:\" "E:\") do (
  if exist "%%~P" (
    for /f "delims=" %%D in ('dir /s /b "%%~P\fit-wardrobe.py" 2^>nul') do (
      set "ROOT=%%~dpD.."
      goto :have
    )
  )
)

REM 4. Not on this PC. Clone it.
echo Repo not found. Cloning to %CLONE%
git clone --branch %BRANCH% "%REPO%" "%CLONE%"
if errorlevel 1 (
  echo Clone failed. Sign in to GitHub, or clone the private repo yourself, then run this again.
  pause
  exit /b 1
)
set "ROOT=%CLONE%"

:have
cd /d "%ROOT%"
echo Repo: %CD%
echo Pulling %BRANCH% ...
git fetch origin
git checkout %BRANCH%
git pull origin %BRANCH%
if errorlevel 1 (
  echo git pull failed.
  pause
  exit /b 1
)

echo.
echo Blender: %BLENDER%
"%BLENDER%" --background --python scripts/fit-wardrobe.py -- --gap 0.003 --maxhole 48
if errorlevel 1 (
  echo Blender fit failed.
  pause
  exit /b 1
)

echo.
echo Copying fitted wardrobe to %DESKTOP%
if not exist "%DESKTOP%" mkdir "%DESKTOP%"
xcopy /E /I /Y "src\renderer\src\assets\attire3d-fitted" "%DESKTOP%\attire3d-fitted" >nul
copy /Y "scripts\fit-wardrobe.bat" "%DESKTOP%\fit-wardrobe.bat" >nul
echo.
echo Done.
echo   Fitted GLBs: %DESKTOP%\attire3d-fitted
pause
