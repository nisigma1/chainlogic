@echo off
setlocal
pushd "%~dp0"
if errorlevel 1 (
 echo Dosja e ChainLogic nuk mund te hapej.
 pause
 exit /b 1
)
where npm.cmd >nul 2>nul
if errorlevel 1 (
 echo Kerkohet Node.js 22.16 ose me i ri me npm. Pas instalimit, hape perseri kete skedar.
 popd
 pause
 exit /b 1
)
call npm.cmd run start:live-local -- --open
set "RESULT=%ERRORLEVEL%"
popd
if not "%RESULT%"=="0" pause
exit /b %RESULT%
