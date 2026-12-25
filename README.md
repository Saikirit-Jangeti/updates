# Our Daily Tracker

A shared daily journal and tracker for couples to post everything about their day:
- **Tasks & What We Did** (with checkable items and tags)
- **What We Studied** (topics, duration, and notes)
- **What We Learned / New Things Known**
- **Everything That Happened Today** (life stories, moments, and highlight of the day)
- **Moods, Streaks, Emoji Reactions & Partner Comments**
- **Monthly Calendar, Full-Text Search, Dark Mode & JSON Backup**

## Run Locally

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Build the frontend:
   ```bash
   npm run build
   ```
3. Start the app:
   ```bash
   npm start
   ```
   Then open http://localhost:4000 in your browser (or double-click `start.bat`).

### Access from your girlfriend's phone on the same Wi-Fi
Run `ipconfig` in PowerShell/CMD to find your PC's IPv4 address (e.g. `192.168.1.25`), then open `http://192.168.1.25:4000` on her phone.

### Host Online (so you can both post from anywhere)
Deploy this folder to any Node.js host with persistent disk storage (such as Render, Railway, or Fly.io):
- **Build command:** `npm run install:all && npm run build`
- **Start command:** `npm start`
- **Environment variables:**
  - `AUTH_SECRET`: a random secret string for signing login tokens
  - `DATA_DIR`: path to your persistent disk/volume (defaults to `server/data`)
