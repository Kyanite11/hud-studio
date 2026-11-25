@echo off
rem Builds "HUD Studio.scr" next to this file with the C# compiler that ships
rem with Windows (.NET Framework 4). No downloads, no SDK. A copy goes to
rem app\assets\hud-studio.scr, which the studio's Screensaver button hands out.
set CSC=%WINDIR%\Microsoft.NET\Framework64\v4.0.30319\csc.exe
if not exist "%CSC%" set CSC=%WINDIR%\Microsoft.NET\Framework\v4.0.30319\csc.exe
"%CSC%" /nologo /target:winexe /optimize+ /out:"%~dp0HUD Studio.scr" /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "%~dp0HudScreensaver.cs" || exit /b 1
copy /y "%~dp0HUD Studio.scr" "%~dp0..\app\assets\hud-studio.scr" >nul
echo Built "%~dp0HUD Studio.scr" and app\assets\hud-studio.scr
