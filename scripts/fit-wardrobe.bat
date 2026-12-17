@echo off
setlocal
REM Clones or pulls grok/apex-sim-coach-FIX from GitHub onto the Desktop, then fits the wardrobe.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "BRANCH=grok/apex-sim-coach-FIX"
set "REPO=https://github.com/truelemon26-byte/apex-sim-coach.git"
set "CLONE=%USERPROFILE%\Desktop\apex-sim-coach"
set "OUT=%USERPROFILE%\Desktop\apex-sim-coach-FIX"
if not exist "%BLENDER%" (
  echo Blender not found at %BLENDER%
  pause
  exit /b 1
)

if not exist "%CLONE%\.git" (
  echo Cloning %REPO%
  echo branch %BRANCH%
  echo into %CLONE%
  git clone --branch %BRANCH% "%REPO%" "%CLONE%"
  if errorlevel 1 (
    echo Clone failed. The repo is private. Sign in to GitHub, then run this again.
    pause
    exit /b 1
  )
) else (
  echo Pulling %BRANCH% in %CLONE%
  git -C "%CLONE%" fetch origin
  git -C "%CLONE%" checkout %BRANCH%
  git -C "%CLONE%" pull origin %BRANCH%
  if errorlevel 1 (
    echo git pull failed.
    pause
    exit /b 1
  )
)

cd /d "%CLONE%"
echo.
echo Repo: %CD%
echo Blender: %BLENDER%
"%BLENDER%" --background --python scripts/fit-wardrobe.py -- --gap 0.003 --maxhole 48
if errorlevel 1 (
  echo Blender fit failed.
  pause
  exit /b 1
)

echo.
echo Copying fitted wardrobe to %OUT%
if not exist "%OUT%" mkdir "%OUT%"
xcopy /E /I /Y "src\renderer\src\assets\attire3d-fitted" "%OUT%\attire3d-fitted" >nul
echo.
echo Done.
echo   Repo:   %CLONE%
echo   Fitted: %OUT%\attire3d-fitted
pause
