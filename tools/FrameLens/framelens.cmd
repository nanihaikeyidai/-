@echo off
setlocal
set "ELECTRON_RUN_AS_NODE=1"
set "NODE_OPTIONS="
set "CLI=%~dp0resources\app\cli.js"
if exist "%~dp0app\cli.js" set "CLI=%~dp0app\cli.js"
"%~dp0FrameLens.exe" "%CLI%" %*
exit /b %errorlevel%
