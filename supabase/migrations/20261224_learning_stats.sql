-- Ôn tập: XP per day, daily goal, best streak and the sound switch, kept in the account so they
-- follow you between devices. The site works without this table (progress then stays on the
-- device) and starts syncing as soon as it exists.
-- Run once in the Supabase SQL Editor. Safe to run again.

begin;

create table if not exists learning_stats (
  user_id uuid primary key references auth.users(id) on delete cascade,
  days jsonb not null default '{}'::jsonb,       -- { "YYYY-MM-DD": xp }, last ~4 months
  goal smallint not null default 20,
  best integer not null default 0,              -- best streak, in days
  sound boolean not null default true,
  set_at bigint not null default 0,             -- when goal/sound last changed (ms), newest wins
  updated_at timestamptz not null default now()
);

alter table learning_stats drop constraint if exists learning_stats_days_shape;
alter table learning_stats add constraint learning_stats_days_shape
  check (jsonb_typeof(days) = 'object' and pg_column_size(days) <= 16384);
alter table learning_stats drop constraint if exists learning_stats_goal;
alter table learning_stats add constraint learning_stats_goal check (goal in (20, 50, 100));
alter table learning_stats drop constraint if exists learning_stats_best;
alter table learning_stats add constraint learning_stats_best check (best between 0 and 100000);
alter table learning_stats drop constraint if exists learning_stats_set_at;
alter table learning_stats add constraint learning_stats_set_at check (set_at >= 0);

alter table learning_stats enable row level security;
drop policy if exists "own learning_stats" on learning_stats;
create policy "own learning_stats" on learning_stats for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update, delete on learning_stats to authenticated;

commit;
