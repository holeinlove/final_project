@echo off
setlocal
set "NODEBIN=%LOCALAPPDATA%\ChatDatingStudio\runtime\node.exe"
if not exist "%NODEBIN%" set "NODEBIN=node"
"%NODEBIN%" "%~dp0scripts\start.cjs" %*
if errorlevel 1 pause
