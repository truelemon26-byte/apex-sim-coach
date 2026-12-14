@echo off
setlocal
REM Drag-drop wardrobe. Clones the repo, opens the drop folders, watches them.
REM Drop a glove into gloves-left or gloves-right and Blender opens with it fitted.

set "BLENDER=C:\Program Files\Blender Foundation\Blender 5.3\blender.exe"
set "BRANCH=grok/apex-sim-coach-FIX"
set "REPO=https://github.com/truelemon26-byte/apex-sim-coach.git"
set "CLONE=%USERPROFILE%\Desktop\apex-sim-coach"
set "DROP=%USERPROFILE%\Desktop\apex-wardrobe-drop"
if not exist "%BLENDER%" (
  echo Blender not found at %BLENDER%
  pause
  exit /b 1
)

if not exist "%CLONE%\.git" (
  echo Cloning %REPO% into %CLONE%
  git clone --branch %BRANCH% "%REPO%" "%CLONE%"
  if errorlevel 1 (
    echo Clone failed. The repo is private. Sign in to GitHub, then run this again.
    pause
    exit /b 1
  )
) else (
  echo Pulling %BRANCH%
  git -C "%CLONE%" fetch origin
  git -C "%CLONE%" checkout %BRANCH%
  git -C "%CLONE%" pull origin %BRANCH%
)

for %%S in (suit gloves-left gloves-right boots-left boots-right helmet fitted) do (
  if not exist "%DROP%\%%S" mkdir "%DROP%\%%S"
)

echo.
echo Drop folders: %DROP%
echo   suit  gloves-left  gloves-right  boots-left  boots-right  helmet
echo Fitted GLBs land in %DROP%\fitted
echo.
start "" explorer "%DROP%"
echo Watching. Close this window to stop.
py -3 "%CLONE%\scripts\wardrobe-watch.py" "%BLENDER%" "%DROP%" "%CLONE%"
if errorlevel 1 python "%CLONE%\scripts\wardrobe-watch.py" "%BLENDER%" "%DROP%" "%CLONE%"
pause
