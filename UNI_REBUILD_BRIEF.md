# Uni Revision Tracker – rebuild brief

**For:** Claude Code, working in `C:\My Files\Coding\Revision`
**Owner:** Freddie Wadley – first-year BSc Accounting & Finance, Warwick Business School (WBS)
**Written:** 28 Nov 2026, in a claude.ai chat where Freddie's notes, my.wbs and the past-papers portal were reviewed

Freddie isn't a developer. Explain anything he has to click (Supabase, Render, GitHub) step by step, in plain English.

---

## 1. What this is

This repo is Freddie's old A-level revision tracker: React 19 + Vite 8 + Tailwind 4 + Supabase + Recharts, deployed to Render as a static site. Its Supabase project has been deleted and the A-level version won't be used again. **Rewrite it in place** as a uni tracker for his January 2027 exams. Git history keeps the old version, so there's no need to copy anything.

Keep what worked:
- the stopwatch study-session logger
- the exam countdown
- the analytics charts
- the auto light/dark theme
- the sidebar layout with mobile bottom tabs

## 2. Deadlines that drive the design

| Date | Module | What | Weight |
|---|---|---|---|
| Thu 3 Dec, 12:00 | CORE | Group report | 20% |
| Thu 10 Dec, 12:00 | CORE | Peer assessment | (adjusts the group mark) |
| Mon 14 Dec, 12:00 | FA | SmartBook weekly reading & quizzes | **30%** |
| Mon 14 Dec, 12:00 | FM / Stats / CORE | Participation | 10% each |
| 11–15 Jan 2027 | FM, FA, Stats | Exams (exact days TBC) | 90% / 70% / 80% |
| Mon 25 Jan, 12:00 | CORE | Individual essay + inquiry log | 70% |

The University expects to publish the January timetable in w/c 30 Nov, with personalised timetables in w/c 7 Dec.

Aim to have a usable first version (Today, Topics, Deadlines and Past papers, all seeded) live in one or two sessions. Polish can come later.

## 3. Data already prepared – `seed/`

All of this comes from Freddie's OneNote notes, my.wbs and the past-papers portal, as at 28 Nov 2026. Treat it as the starting truth.

- **`seed/modules.json`**: the 4 modules, with:
  - code, module leader, my.wbs id and URL, colour
  - the exam format from past papers
  - assessment components with weights and due dates
  - the exam period dates
- **`seed/topics.json`**: 49 topics, each with:
  - a stable `key`, module and teaching week
  - `notes_coverage` (Full / Partial / Missing / Not taught yet)
  - `gap_note`, a short action that sometimes includes how often the topic appears in past papers
  - `confidence` (null until Freddie rates it: Low / OK / Strong) and `practised`
- **`seed/plan.json`**: a day-by-day plan from 28 Nov 2026 to 25 Jan 2027. Each day has a phase and 1–3 sessions, each tagged with a module where one applies. The exam-week rows are placeholders until the timetable is out.
- **`seed/past_papers.json`**: 11 real past papers with portal URLs:
  - FM 2024–26
  - Stats 2022–26
  - IB1460 Accounting for Business 2024–26, as a stand-in for FA because no IB124 papers exist

  Where they were read, each paper has a per-question breakdown: label, marks, linked topic keys and a one-line description.

The same data also lives in a Claude Sheet ("January 2027 Revision Plan") that Freddie has been using. Once the app is live, the app becomes the source of truth.

## 4. What to build

### Auth and security (do this first)
- The old schema let anyone with the anon key read and write everything, and that key ships in the site's JavaScript. **Don't repeat that.**
- Use Supabase Auth with email magic link, single user. Every table gets `user_id uuid references auth.users default auth.uid()`, with RLS policies of `auth.uid() = user_id` for select, insert, update and delete.
- Never put the service-role key in the frontend or in Render's environment.
- Replace the old `.env` values. Make sure `.env` is git-ignored (it already is) and never committed.

### Schema (write it as a fresh `supabase-schema.sql`)
- **modules:** key, code, name, leader, mywbs_url, colour, exam_format
- **assessments:** module_id, name, kind (exam | coursework | participation | quiz), weight, due_at, due_note, status (todo | done), mark, note. Exams also get exam_date, start_time, duration, room, filled in once the timetable is out.
- **topics:** module_id, key, week, name, notes_coverage, confidence, gap_note, practised, last_reviewed
- **plan_days** (date, phase) and **plan_sessions** (day_id, slot, module_id, text, done, done_at)
- **study_sessions:** module_id, topic_id (nullable), plan_session_id (nullable), duration_minutes, note, started_at
- **past_papers:** module_id, code, year, title, url, rubric, status (not started | attempted | marked), attempted_on, timed
- **paper_questions:** paper_id, label, marks_available, marks_scored, description, note
- **paper_question_topics:** a join table linking questions to topics

### Seeding
- Add a **"Load starting data"** button in Settings. It appears only when the user's tables are empty, reads the files in `seed/` (bundled at build time), and inserts everything under the signed-in user.
- Make it idempotent: no duplicates if it's pressed twice.
- Also add **Export JSON** and **Import JSON**, so updates can be pasted in later and Freddie has a backup.

### Tabs
1. **Today** (new; the landing page). It shows:
   - countdowns to the next deadline and to each exam
   - today's plan sessions with tick boxes
   - a "Start" button on each session that opens the stopwatch pre-tagged with the session's module
   - a "Rest" state on days off

   Stopping the timer logs a study session and ticks the plan session.
2. **Plan:** the full schedule grouped by week and coloured by phase. Freddie can edit a session's text, tick it, or move it to another day. A "Shift exam week" helper lets him set each exam's date and reorders the 4–15 Jan rows, so the "1st/2nd/3rd exam" placeholders become real module names.
3. **Topics:** grouped by module, then week. Each topic shows:
   - two chips: notes coverage, and confidence
   - a "high priority" badge when the topic appears in two or more past papers, worked out from `paper_question_topics`
   - the gap note, plus `practised` and `last_reviewed`

   Add filters for Missing/Partial, Low confidence and High priority, and a progress bar for each module.
4. **Past papers:** listed by module with a link to the portal. Freddie can enter marks for each question; a % total and the time taken are shown. Note that the portal needs a Warwick sign-in and **no mark schemes are published**, so marking is done with Claude.
5. **Deadlines & exams:** all the assessments, sorted by date, showing each one's weight and an urgency colour within 14 days (configurable, as in the current Settings). Exam rows get date, time and room once known.
6. **Sessions:** keep the existing logger and stopwatch, now tagged by module and optionally by topic.
7. **Analytics:**
   - hours per module next to each module's exam weight
   - % of topics Full, and % rated Strong, per module
   - past-paper scores over time
   - marks lost by topic, from the per-question marks, to show the weakest topics
8. **Settings:** theme, urgency days, load starting data, export and import.

### Look
Keep the existing dark/light theme logic and Tailwind setup. Give each module a consistent colour (from `modules.json`) throughout the app. It must work well on a phone, which is where Freddie will tick things off.

## 5. Populating from the live sources (using Claude in Chrome)

Freddie wants the build to pull fresh data from his real accounts. Do this with **Claude in Chrome**, in his own signed-in browser. The app itself must never log in to my.wbs or store any Warwick credentials.

Rules:
- **Freddie signs in himself.** Never type his password or handle multi-factor authentication.
- **Read only.** Don't submit, upload or post anything on my.wbs, and don't click any "Submit Now" button.
- Store links, never copies of university materials. Don't commit PDFs or slides to the repo, because the GitHub repo may be public for Render.
- Show Freddie a short summary of what changed against `seed/` before overwriting anything.

What to collect, then write back into `seed/*.json` (or import through the app):

1. **my.wbs module pages** (ids are in `modules.json`, e.g. `https://my.wbs.ac.uk/-/academic/378154/home/`):
   - **Assessment pages:** check weights and dates. The exam dates there show "n/a"; WBS says to trust only the University exam timetable for those.
   - **Study Materials:** look for new week 9 and 10 lecture topics. Turn any newly taught topics into topic rows (e.g. FM dividend policy, Stats regression, FA ratios 2), and update rows marked "Not taught yet".
   - **FM:** the "Formula Sheet" item (posted 19 Nov) and anything in Stats' "Revision Materials" folder (empty on 28 Nov).
   - **FA:** the week 10 "Module Recap and Revision" item. If it includes a specimen paper, add it as a past paper.
   - **Faster method:** pages under `https://my.wbs.ac.uk/-/academic/<id>/...` can be fetched as same-origin requests from a signed-in my.wbs tab. `moduleguide/?mode=print` returns the whole module guide as text.
2. **Past-papers portal:** `https://warwick.ac.uk/services/exampapers/?q=IB1140` (and `IB149`, `IB1460`); needs a Warwick sign-in. `seed/past_papers.json` already lists everything found on 28 Nov. Fill in the per-question breakdowns that are still empty (Stats 2022 and 2023, IB1460 2024 and 2025). Chrome's PDF viewer exposes no text, so either read the pages visually or fetch the PDF as an ArrayBuffer and parse its text.
3. **Exam timetable** (once published): <https://warwick.ac.uk/services/academicoffice/examinations/students/examination_dates/> leads to the personalised timetable. Fill in date, time and room for each exam, then run "Shift exam week".

## 6. Deploy

- **Supabase:** create a new project, run `supabase-schema.sql`, enable email auth, and set the Site URL and redirect URLs to the Render URL and `http://localhost:5173`.
- **Render:** a static site. The build is `npm install && npm run build`, publishing `dist`. Set the env vars `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and add a rewrite of `/*` to `/index.html`.
- **README:** update it to describe the uni version.

## 7. Done when

- Freddie can sign in on his phone, open **Today**, and see the sessions for that date.
- Topics shows all 49 seeded topics with coverage, plus priority badges driven by the papers.
- Past papers lists the 11 papers with working links, and per-question marks can be entered.
- Deadlines shows the table in section 2, and exams can be given real dates.
- Nobody signed out can read or write any data. Check this in a private window.
