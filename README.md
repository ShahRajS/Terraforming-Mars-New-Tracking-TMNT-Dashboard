# Terraforming Mars New Tracking (TMNT) Dashboard

Public web app for archiving and analyzing **Terraforming Mars** games played on [terraforming-mars.herokuapp.com](https://terraforming-mars.herokuapp.com/). Built with **Next.js (App Router)**, **Tailwind CSS**, **Recharts**, **Gemini Vision**, and **Supabase** (free tier Postgres + Email Verification Auth + Storage), designed for zero-cost hosting on **Vercel**.

## Credits & Acknowledgments
- **Web App:** Built for games played on [Terraforming Mars Web App](https://terraforming-mars.herokuapp.com/).
- **Open-Source Game Engine:** Huge thanks to the contributors of [terraforming-mars/terraforming-mars](https://github.com/terraforming-mars/terraforming-mars), whose open-source implementation and game logs power this tracker.

## Features
- **Public Dashboards (No Login Needed to View):**
  - Sortable **Player Leaderboard** with Elo ratings, win %, average VP, and average placement
  - **VP Source Breakdown** stacked bar charts (TR, Milestones, Awards, Greenery, City, Cards)
  - **Hall of Records**, **Corporation Meta**, **Player Profiles**, and **Head-to-Head Comparator**
- **Account Creation with Email Verification:**
  - Free sign-up & email confirmation powered by Supabase Auth
  - Only email-verified accounts can upload games, delete their own uploads, or merge player aliases (e.g. `yb` → `Yeongbok`)
- **Mandatory Screenshot + Optional `.txt` Game Log Upload:**
  - **Screenshot:** Extracted via Gemini (`gemini-2.5-flash`) with component-sum validation and an inline review/edit table before publishing
  - **Optional `.txt` Game Log:** Deterministically parsed to unlock Preludes, Milestones, Awards, Colonies & Trades, Tiles placed, Cards Played per Generation chart, Take-That Attack Log, and a searchable Card Play Timeline

---

## Free Deployment Setup (Supabase + Vercel)

### 1. Create a Free Supabase Project
1. Sign up at [supabase.com](https://supabase.com) and create a new project (Free Tier).
2. Open **SQL Editor**, paste the entire contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**. This creates all tables, Row Level Security policies (public read, email-verified upload), and the `game-uploads` storage bucket.
3. In **Authentication → URL Configuration**:
   - Set **Site URL** to your Vercel URL (e.g. `https://mars-ledger.vercel.app`)
   - Add `http://localhost:3000/auth/callback` and `https://your-app.vercel.app/auth/callback` to **Redirect URLs**
   - Ensure **Confirm email** is enabled under **Authentication → Providers → Email**.
4. Copy your **Project URL** and **anon public key** from **Settings → API**.

### 2. Get a Free Gemini API Key
1. Generate a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey).

### 3. Run Locally
```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and GEMINI_API_KEY
npm run dev
```
> Without Supabase keys configured, the app runs in **Demo Preview Mode** using the sample screenshots and game log in `sample-data/`.

### 4. Deploy to Vercel (Free Hobby Tier)
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Add these Environment Variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
   - `GEMINI_MODEL` (optional, defaults to `gemini-2.5-flash`)
4. Click **Deploy**.

## Tests
```bash
npm test
npm run build
```
