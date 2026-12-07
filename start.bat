@echo off
title Typeflow Launcher
cd /d "%~dp0"

echo ========================================================
echo                  Starting Typeflow
echo ========================================================
echo.

REM Verify Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not found on your system PATH!
    echo Please install Node.js from https://nodejs.org
    echo.
    pause
    exit /b 1
)

REM Check if dependencies are installed
if not exist "node_modules\" (
    echo [INFO] Dependencies not detected. Running npm install...
    call npm install
    if %errorlevel% neq 0 (
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b %errorlevel%
    )
)

echo [INFO] Launching Typeflow...
call npm start
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Typeflow exited with an error code: %errorlevel%
    pause
)
