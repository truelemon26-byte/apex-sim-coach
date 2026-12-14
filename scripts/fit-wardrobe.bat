@echo off
setlocal
REM Pulls grok/apex-sim-coach-FIX, fits the wardrobe, copies the result to the Desktop.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "BRANCH=grok/apex-sim-coach-FIX"
set "DESKTOP=%USERPROFILE%\Desktop\apex-sim-coach-FIX"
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
if errorlevel 1 (
  echo Blender fit failed.
  pause
  exit /b 1
)

echo.
echo Copying fitted wardrobe to %DESKTOP%
if not exist "%DESKTOP%" mkdir "%DESKTOP%"
if exist "src\renderer\src\assets\attire3d-fitted" (
  xcopy /E /I /Y "src\renderer\src\assets\attire3d-fitted" "%DESKTOP%\attire3d-fitted" >nul
)
copy /Y "scripts\fit-wardrobe.bat" "%DESKTOP%\fit-wardrobe.bat" >nul
copy /Y "scripts\fit-wardrobe.py" "%DESKTOP%\fit-wardrobe.py" >nul
copy /Y "docs\WARDROBE-BLENDER.md" "%DESKTOP%\WARDROBE-BLENDER.md" >nul 2>&1
echo.
echo Done.
echo   Fitted GLBs: %DESKTOP%\attire3d-fitted
echo   This bat:    %DESKTOP%\fit-wardrobe.bat
pause
