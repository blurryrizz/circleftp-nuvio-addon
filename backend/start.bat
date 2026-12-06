@echo off
title CircleFTP Backend
cd /d "%~dp0.."
node backend\server.mjs
if errorlevel 1 (
  echo.
  echo Backend stopped. Make sure Node.js is installed.
  pause
)
