@echo off
setlocal
set "HEARTLINE_ROOT=%~dp0"
powershell.exe -NoProfile -Command "$p = Join-Path $env:HEARTLINE_ROOT 'scripts\start.cjs'; $nodes = Get-CimInstance Win32_Process -Filter \"Name='node.exe'\"; foreach ($hostGame in $nodes) {if ($hostGame.CommandLine -and $hostGame.CommandLine.IndexOf($p,[StringComparison]::OrdinalIgnoreCase) -ge 0) {foreach ($server in $nodes) {if ($server.ParentProcessId -eq $hostGame.ProcessId -and $server.CommandLine -like '*server*index.mjs*') {Stop-Process -Id $server.ProcessId -ErrorAction SilentlyContinue}}}}"
