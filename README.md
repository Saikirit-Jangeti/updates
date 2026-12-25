# Private Circle Daily Tracker

An invite-only private hub built with **Python (FastAPI + SQLAlchemy + SQLite)** and **React (Vite)** for your approved circle:
- **Invite-Only Login & Admin Access Control** (only the Main Admin can add, revoke, or remove members)
- **Interactive Dashboards & Consistency Heatmaps**
- **Daily Logs** (Tasks, Studies, Learnings, Moods, Life Notes, Reactions, Comments)
- **Personal Photos & Videos Vault** (attach & describe images/videos in Daily Logs and browse in Gallery)
- **Connected Profiles Hub** (LeetCode, GitHub, Codeforces live stats + LinkedIn & custom links)
- **Internal-Only Private Feed** (posts stay strictly inside this website, never cross-posted)

---

## Run Locally

1. Install frontend & Python dependencies:
   ```bash
   npm run install:all
   ```
2. Build the React frontend:
   ```bash
   npm run build
   ```
3. Start the server:
   ```bash
   npm start
   ```
   Open **http://localhost:4000** (or double-click `start.bat` on Windows).

---

## Deploy Online on Render (Free Tier + Permanent Supabase Storage)

With **Supabase**, all your database records, daily logs, profiles, and uploaded photos/videos are stored permanently in the cloud—even on Render's **Free** plan!

### 1. Create a Free Supabase Project
1. Go to [Supabase](https://supabase.com/) and create a new project.
2. **Database URL:** Go to **Project Settings → Database → Connection string → URI** (use the Transaction/Session pooler URI and replace `[YOUR-PASSWORD]` with your database password).
3. **Storage Keys:** Go to **Project Settings → API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **`service_role` secret key** → `SUPABASE_SERVICE_ROLE_KEY`

*(To use Supabase locally too, copy `backend/.env.example` to `backend/.env` and fill in those 3 values.)*

### 2. Deploy to Render
1. Push this repository to **GitHub**.
2. Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Blueprint** and select your repo.
3. Render will detect `render.yaml` (`plan: free`) and ask for:
   - `DATABASE_URL`
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Click **Apply** — your private circle website will build and go live with permanent Supabase storage!

### Option 3: Deploy with Docker (VPS / Fly.io / Self-Host)
```bash
docker build -t daily-tracker .
docker run -d \
  -p 4000:4000 \
  -v daily_tracker_data:/app/data \
  -e AUTH_SECRET="change-this-to-a-long-random-secret" \
  --name daily-tracker \
  daily-tracker
```
