@echo off
setlocal
REM Double-click from anywhere. Pulls grok/apex-sim-coach-FIX, then fits the wardrobe.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "BRANCH=grok/apex-sim-coach-FIX"
if not exist "%BLENDER%" (
  echo Blender not found at:
  echo   %BLENDER%
  echo Edit BLENDER= at the top of this file if yours is elsewhere.
  pause
  exit /b 1
)

REM Repo root: this file lives in scripts\, so root is one level up.
set "ROOT=%~dp0.."
cd /d "%ROOT%"
if not exist "scripts\fit-wardrobe.py" (
  echo Not in the apex-sim-coach repo. Looking under %USERPROFILE% ...
  for /f "delims=" %%D in ('dir /s /b "%USERPROFILE%\fit-wardrobe.py" 2^>nul') do (
    set "FOUND=%%~dpD"
    goto :found
  )
  echo Could not find fit-wardrobe.py under %USERPROFILE%.
  pause
  exit /b 1
)
goto :pull

:found
cd /d "%FOUND%\.."

:pull
echo Repo: %CD%
echo Pulling %BRANCH% ...
git fetch origin
git checkout %BRANCH%
git pull origin %BRANCH%
if errorlevel 1 (
  echo git pull failed. Fix the repo, then run this again.
  pause
  exit /b 1
)

echo.
echo Blender: %BLENDER%
"%BLENDER%" --background --python scripts/fit-wardrobe.py -- --gap 0.003 --maxhole 48
echo.
echo Done. Fitted GLBs are in src\renderer\src\assets\attire3d-fitted
pause
