@echo off
setlocal
cd /d "%~dp0"
echo Keep this window open. Press Ctrl+C to stop FrameLens Web.
"%~dp0framelens.cmd" web %*
