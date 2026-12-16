@echo off
REM Build ApexWardrobe.exe on Windows. Run from wardrobe-app.
py -3 -m pip install pyinstaller
py -3 -m PyInstaller --noconfirm --onefile --windowed --name ApexWardrobe --add-data "index.html;." server.py
echo.
echo Installer exe: dist\ApexWardrobe.exe
echo Copy dist\ApexWardrobe.exe to the repo root if you want it in the GitHub folder.
