@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-research-assistant.ps1"
if errorlevel 1 pause
