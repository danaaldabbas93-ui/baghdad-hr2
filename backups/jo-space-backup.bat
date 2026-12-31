@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "C:\Users\Hassan\Desktop\jo-space\backups\jo-space-backup.ps1"
set "RC=%ERRORLEVEL%"
endlocal & exit /b %RC%

