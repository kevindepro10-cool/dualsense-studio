@echo off
setlocal
title DualSense 3D Studio

cd /d "%~dp0"
if errorlevel 1 goto error

if not exist "scripts\setup.ps1" (
    echo The file scripts\setup.ps1 is missing. Please extract the entire project.
    goto error
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\setup.ps1"
if errorlevel 1 goto error
exit /b 0

:error
echo.
echo Startup failed. Please check the message above.
echo Press any key to close this window ...
pause >nul
exit /b 1
