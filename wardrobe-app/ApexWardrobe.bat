@echo off
cd /d "%~dp0.."
py -3 wardrobe-app\server.py
if errorlevel 1 python wardrobe-app\server.py
