@echo off
setlocal
set "HEART_PORT=4174"
call "%~dp0Start-Heartline.cmd" --demo %*
