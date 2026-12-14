@echo off
setlocal
REM Double-click this from the repo, or run it from anywhere.
REM Finds the repo root, then runs Blender 5.3 to fit the wardrobe.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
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
  echo Put this bat in the repo's scripts folder, or cd to the repo and run it.
  pause
  exit /b 1
)
goto :run

:found
cd /d "%FOUND%\.."

:run
echo Repo: %CD%
echo Blender: %BLENDER%
"%BLENDER%" --background --python scripts/fit-wardrobe.py -- --gap 0.003 --maxhole 48
echo.
echo Done. Fitted GLBs are in src\renderer\src\assets\attire3d-fitted
pause
