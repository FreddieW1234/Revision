# Revision Tracker – uni edition (January 2027)

A personal revision tracker for first-year BSc Accounting & Finance at WBS:
Financial Management (IB1140), Introduction to Financial Accounting (IB1240),
Introduction to Statistics (IB1490) and CORE (IB1450).

Built with React 19, Vite 8, Tailwind 4, Recharts and Supabase. Hosted on Render as a static site.

## What's in it

| Tab | What it does |
|---|---|
| **Today** | Countdowns to the next deadline and each exam, today's planned sessions with tick boxes, and a **Start** button that opens the stopwatch already tagged with the module. Stopping the timer logs the study session and ticks the plan item. Days off show a rest screen. |
| **Plan** | The whole day-by-day plan (28 Nov → 25 Jan), grouped by week and coloured by phase. Tap a session to edit it or move it to another day. **Shift exam week** takes your real exam dates and rewrites the "your 1st/2nd/3rd exam" rows with real module names. |
| **Topics** | All topics by module and week, with notes coverage and confidence (tap a chip to change it), a ★ high-priority badge for topics in 2+ past papers, gap notes, *practised* and *last reviewed*. Filters and a progress bar for each module. |
| **Past papers** | The 11 past papers, with links to the Warwick portal. Enter the marks for each question to get a % score. No mark schemes are published, so mark your answers with Claude. |
| **Deadlines & exams** | Every assessment sorted by date, with its weight and a red highlight when it's due soon. Exams get a date, time and room once the timetable is out. |
| **Sessions** | Stopwatch, a form for logging sessions by hand, and your history. Each session can be tagged with a module and topic. |
| **Analytics** | Hours per module, topic readiness, weekly hours, past-paper scores over time, and the topics where you lose the most marks. |
| **Settings** | Theme, urgency days, **Load starting data**, **Export JSON** (backup) and **Import JSON**. |

The starting data lives in `seed/` and is built into the site. Once you've loaded it, the app is the source of truth.

## Security

- You sign in with a link sent to your email. There's no password.
- Every database row belongs to your account. Row Level Security means only you can read or change your rows.
- Signed-out visitors (the public "anon" key that ships in the website) have **no access to any table**.
- Never put the Supabase **service_role** / **secret** key anywhere in this project or in Render.
- `.env` is git-ignored. Never commit it, and never commit Warwick PDFs, slides or other university material. The app only stores links.

---

## One-time setup (plain English)

### 1. Supabase (the database)

1. Go to <https://supabase.com>, sign in and click **New project**. Give it any name (e.g. `revision-uni`), choose a database password (save it in your password manager, the app doesn't need it), pick the **London** region, then click **Create new project**. Wait a minute while it sets up.
2. In the left sidebar, click **SQL Editor**, then **New query**.
3. Open `supabase-schema.sql` from this folder, copy everything, paste it into the editor, and click **Run**. You should see "Success. No rows returned".
4. In the left sidebar, open **Authentication** → **Sign In / Providers**. Check that **Email** is turned on (it is by default).
5. Still in **Authentication**, open **URL Configuration**:
   - **Site URL**: your Render address, e.g. `https://revision-xxxx.onrender.com` (put `http://localhost:5173` here until you have one).
   - **Redirect URLs**: click **Add URL** and add both `http://localhost:5173` and your Render address.
6. Click the **Connect** button at the top of the project (or go to **Project Settings** → **API Keys**) and copy:
   - the **Project URL** (looks like `https://abcd1234.supabase.co`)
   - the **anon** / **publishable** key. **Not** the `service_role` / secret one.

### 2. Run it on your computer

1. Open `.env` in this folder and replace the two lines with your new values:
   ```
   VITE_SUPABASE_URL=https://abcd1234.supabase.co
   VITE_SUPABASE_ANON_KEY=the-anon-or-publishable-key
   ```
2. In a terminal in this folder, run `npm install` once, then `npm run dev`.
3. Open <http://localhost:5173>, enter your email, and click the link in the email you get.
4. Go to **Settings** → **Load starting data**.

### 3. Lock it to just you

After you've signed in once, go back to Supabase → **Authentication** → **Sign In / Providers** and turn **off** "Allow new users to sign up". Then nobody else can create an account. Even if someone did, Row Level Security would stop them seeing your data.

### 4. Render (the website)

1. Push this repo to GitHub (it's `FreddieW1234/Revision`).
2. On <https://render.com>, open your existing static site for this repo (or click **New** → **Static Site** and pick the repo).
3. Settings:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
4. **Environment**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` with the same values as your `.env`. Delete any old values from the A-level project.
5. **Redirects/Rewrites**: add a rule with Source `/*`, Destination `/index.html`, Action **Rewrite**.
6. Click **Manual Deploy** → **Deploy latest commit**. When it's live, put the Render URL into Supabase's Site URL and Redirect URLs (step 1.5).
7. On your phone, open the Render URL and sign in. In Safari, tap Share → **Add to Home Screen** for an app-like icon.

### 5. Check nobody else can see your data

- Open the Render URL in a **private / incognito window**. You should only see the sign-in screen.
- Optional technical check: in PowerShell, ask the database for topics using only the public key. It should be refused ("permission denied"), not return data:
  ```powershell
  curl.exe "https://YOUR-PROJECT.supabase.co/rest/v1/topics?select=*" -H "apikey: YOUR-ANON-KEY"
  ```

## Good to know

- **Sign-in emails**: Supabase's built-in email service only sends a few emails an hour. If a link doesn't arrive, wait a bit. Open the link on the device you want to use (e.g. your phone).
- **6-digit code instead of a link** (optional, handy on a phone): in Supabase → **Authentication** → **Emails** → **Magic Link**, add `{{ .Token }}` to the template. The sign-in screen has a box for the code.
- **When the exam timetable is out**: go to Plan → **Shift exam week**, or edit each exam in Deadlines, and enter the date, time and room. The exam-prep rows are rewritten in exam order. You can run it again if the dates change.
- **Updating data** (e.g. new week 9–10 topics, or question breakdowns from Claude): Settings → **Import JSON** accepts the same shape as the files in `seed/`. It shows what will be added or changed before saving, and it keeps your ticks, ratings and marks. A file from **Export JSON** restores a full backup.
- **Trying the app without Supabase**: `npm run dev:local` runs it on <http://localhost:5174> with a throwaway database stored in the browser. This mode only works on your computer, never on the live site.

## Project layout

```
seed/                    starting data (modules, topics, plan, past papers)
supabase-schema.sql      database tables + security rules
src/App.jsx              layout, tabs, theme
src/data/store.jsx       loads your data and saves changes
src/lib/merge.js         "Load starting data" / Import JSON (no duplicates)
src/lib/examShift.js     "Shift exam week"
src/components/          one file per tab, plus the timer and sign-in
```
