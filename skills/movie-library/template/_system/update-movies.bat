@echo off
cd /d "%~dp0"
echo ==============================================
echo  STEP 1/3: Movies  (scan folders + IMDb lookup)
echo ==============================================
node update-movies.mjs
if errorlevel 1 echo *** Movies step FAILED - see error above ***
echo.
echo ==============================================
echo  STEP 2/3: Series
echo ==============================================
node update-series.mjs
if errorlevel 1 echo *** Series step FAILED - see error above ***
echo.
echo ==============================================
echo  STEP 3/3: Actors (photos)
echo ==============================================
node update-actors.mjs
if errorlevel 1 echo *** Actors step FAILED - see error above ***
echo.
echo ==============================================
echo  ALL DONE. Now press Ctrl+F5 in the browser.
echo  Movies with no match: see update-report.txt (NOT FOUND)
echo  Series with no match: see series-report.txt (NOT FOUND)
echo ==============================================
pause
