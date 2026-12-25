@echo off
cd /d "%~dp0"
echo Starting Private Circle Daily Tracker (Python + React) on http://localhost:4000 ...
start "" http://localhost:4000
backend\.venv\Scripts\python backend\main.py
