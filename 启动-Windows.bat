@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动翻翻书……
node server.js
pause
