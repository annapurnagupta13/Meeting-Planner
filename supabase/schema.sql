-- Meeting Planner database schema
-- Paste this whole file into Supabase → SQL Editor → New query → Run.
-- It is safe to run more than once.

create extension if not exists pgcrypto;

-- Key/value settings (Google sign-in token, slot rules, sync status)
create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Weekly hours. weekday: 0 = Sunday … 6 = Saturday. Times are IST.
create table if not exists availability_rules (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 0 and 6),
  start_time text not null,  -- "HH:MM"
  end_time text not null,    -- "HH:MM"
  created_at timestamptz not null default now()
);

-- One-off extra slots
create table if not exists extra_slots (
  id uuid primary key default gen_random_uuid(),
  starts_at timestamptz not null unique,
  created_at timestamptz not null default now()
);

-- Blocked dates (inclusive, IST dates)
create table if not exists blocked_dates (
  id uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date date not null,
  note text,
  created_at timestamptz not null default now()
);

-- Meetings. status: pending | accepted | declined | cancelled | completed | no_show
create table if not exists meetings (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending',
  starts_at timestamptz not null,
  duration_min int not null default 30,
  mode text not null check (mode in ('online','offline')),
  location text,
  agenda text not null,
  private_note text,
  contact_name text not null,
  contact_email text not null,
  contact_whatsapp text not null,
  is_followup boolean not null default false,
  requested_by text not null default 'student', -- 'student' or 'admin'
  parent_meeting_id uuid references meetings(id) on delete set null,
  google_event_id text,
  calendar_link text,
  meet_link text,
  followup_token uuid not null default gen_random_uuid() unique,
  status_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists meetings_starts_at_idx on meetings (starts_at);
create index if not exists meetings_status_idx on meetings (status);

create table if not exists members (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  name text not null,
  email text not null,
  whatsapp text,
  is_primary boolean not null default false,
  position int not null default 0
);
create index if not exists members_meeting_idx on members (meeting_id);

-- Your own feedback on a meeting
create table if not exists admin_feedback (
  meeting_id uuid primary key references meetings(id) on delete cascade,
  rating int check (rating between 1 and 5),
  outcome text,
  notes text,
  action_items text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Feedback from students (stars + comment, saved with their email)
create table if not exists student_feedback (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references meetings(id) on delete cascade,
  email text not null,
  token uuid not null default gen_random_uuid() unique,
  rating int check (rating between 1 and 5),
  comment text,
  expires_at timestamptz not null default (now() + interval '7 days'),
  submitted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Lock everything down: only the server (secret key) can read or write.
alter table settings enable row level security;
alter table availability_rules enable row level security;
alter table extra_slots enable row level security;
alter table blocked_dates enable row level security;
alter table meetings enable row level security;
alter table members enable row level security;
alter table admin_feedback enable row level security;
alter table student_feedback enable row level security;

-- Starter availability (edit later in the app): Mon–Fri 4–7 pm IST, 30-min slots
insert into availability_rules (weekday, start_time, end_time)
select d, '16:00', '19:00' from generate_series(1,5) d
where not exists (select 1 from availability_rules);

insert into settings (key, value) values
  ('slot_rules', '{"slot_minutes":30,"gap_minutes":0,"horizon_days":21,"min_notice_hours":12}')
on conflict (key) do nothing;
