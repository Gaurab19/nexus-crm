@echo off
rem Setup for Windows. Run: setup.cmd
cd /d "%~dp0"
node -e "process.exit(parseInt(process.versions.node) >= 24 ? 0 : 1)" 2>nul
if errorlevel 1 (
  echo Node.js 24 or newer is needed. Get it from https://nodejs.org, then run this again.
  exit /b 1
)
node scripts\setup.mjs
