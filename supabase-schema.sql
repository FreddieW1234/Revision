-- Uni Revision Tracker – Supabase schema
-- Run this once in a NEW Supabase project: SQL Editor → New query → paste → Run.
--
-- Security model
--   * Every row belongs to one signed-in user (user_id defaults to auth.uid()).
--   * Row Level Security only lets a user see and change their own rows.
--   * The "anon" role (anyone who is signed out) has no access to any table at all,
--     so the anon key that ships in the website's JavaScript can't read or write data.

-- ───────────────────────── Tables ─────────────────────────

create table modules (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  key         text not null,                -- FM, FA, ST, CORE
  code        text,                         -- IB1140 …
  name        text not null,
  leader      text,
  mywbs_url   text,
  colour      text not null default 'indigo',
  exam_format text,
  created_at  timestamptz not null default now(),
  unique (user_id, key)
);

create table assessments (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  module_id        uuid not null references modules on delete cascade,
  name             text not null,
  kind             text not null check (kind in ('exam', 'coursework', 'participation', 'quiz')),
  weight           numeric check (weight is null or (weight >= 0 and weight <= 1)),
  due_at           timestamptz,
  due_note         text,
  status           text not null default 'todo' check (status in ('todo', 'done')),
  mark             numeric,
  note             text,
  -- exams only, filled in once the timetable is out
  exam_date        date,
  start_time       time,
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  room             text,
  created_at       timestamptz not null default now(),
  unique (user_id, module_id, name)
);

create table topics (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users on delete cascade,
  module_id      uuid not null references modules on delete cascade,
  key            text not null,
  week           text,
  name           text not null,
  notes_coverage text not null default 'Missing'
                 check (notes_coverage in ('Full', 'Partial', 'Missing', 'Not taught yet')),
  confidence     text check (confidence is null or confidence in ('Low', 'OK', 'Strong')),
  gap_note       text,
  practised      boolean not null default false,
  last_reviewed  date,
  created_at     timestamptz not null default now(),
  unique (user_id, key)
);

create table plan_days (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  date       date not null,
  phase      text,
  created_at timestamptz not null default now(),
  unique (user_id, date)
);

create table plan_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  day_id     uuid not null references plan_days on delete cascade,
  slot       integer not null default 1,
  module_id  uuid references modules on delete set null,
  text       text not null,
  -- original "your 1st exam" / exam-week wording, used by "Shift exam week"
  template   text,
  done       boolean not null default false,
  done_at    timestamptz,
  created_at timestamptz not null default now()
);

create table study_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users on delete cascade,
  module_id        uuid references modules on delete set null,
  topic_id         uuid references topics on delete set null,
  plan_session_id  uuid references plan_sessions on delete set null,
  duration_minutes integer not null check (duration_minutes > 0),
  note             text,
  started_at       timestamptz not null default now(),
  created_at       timestamptz not null default now()
);

create table past_papers (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users on delete cascade,
  module_id     uuid not null references modules on delete cascade,
  code          text not null,
  year          integer not null,
  title         text not null,
  url           text,
  rubric        text,
  status        text not null default 'not started'
                check (status in ('not started', 'attempted', 'marked')),
  attempted_on  date,
  timed         boolean not null default false,
  minutes_taken integer check (minutes_taken is null or minutes_taken > 0),
  note          text,
  created_at    timestamptz not null default now(),
  unique (user_id, code, year)
);

create table paper_questions (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users on delete cascade,
  paper_id        uuid not null references past_papers on delete cascade,
  position        integer not null default 0,
  label           text not null,
  marks_available numeric,
  marks_scored    numeric,
  description     text,
  note            text,
  created_at      timestamptz not null default now(),
  unique (paper_id, label)
);

create table paper_question_topics (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  question_id uuid not null references paper_questions on delete cascade,
  topic_id    uuid not null references topics on delete cascade,
  primary key (question_id, topic_id)
);

-- Helpful indexes
create index on assessments (module_id);
create index on topics (module_id);
create index on plan_sessions (day_id);
create index on study_sessions (started_at);
create index on past_papers (module_id);
create index on paper_questions (paper_id);
create index on paper_question_topics (topic_id);

-- ───────────────────────── Security ─────────────────────────

-- Signed-out visitors (the "anon" role) get nothing.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- Signed-in users may use the tables (RLS below still limits them to their own rows).
-- Stated explicitly so this works even when "Grant API access to new tables
-- automatically" is turned off in the Supabase project settings.
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Row Level Security: each signed-in user only sees and changes their own rows.
do $$
declare t text;
begin
  foreach t in array array[
    'modules', 'assessments', 'topics', 'plan_days', 'plan_sessions',
    'study_sessions', 'past_papers', 'paper_questions', 'paper_question_topics'
  ] loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "own rows: select" on %I for select to authenticated using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "own rows: insert" on %I for insert to authenticated with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "own rows: update" on %I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "own rows: delete" on %I for delete to authenticated using ((select auth.uid()) = user_id)', t);
  end loop;
end $$;
