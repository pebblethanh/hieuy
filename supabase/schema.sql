-- HieuY: Supabase schema. For a NEW project: run this file, then every file in
-- supabase/migrations/ in name order. For the existing project, run only the new migrations.
-- Content tables are public-read; user tables are owner-only via RLS.

create table if not exists categories (
  id text primary key,
  name text not null,
  sort int not null default 0
);

create table if not exists entries (
  id text primary key,
  category_id text not null references categories(id),
  kind text not null check (kind in ('c','w')),     -- c = cụm từ, w = từ
  register smallint not null check (register between 1 and 3),
  advanced boolean not null default false,
  en text not null,
  ipa text,
  vi text not null,
  use_note text not null,
  examples jsonb not null default '[]',             -- [["English","Tiếng Việt"], ...]
  similar_phrases text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null references entries(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);

create table if not exists lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table if not exists list_items (
  list_id uuid not null references lists(id) on delete cascade,
  entry_id text not null references entries(id) on delete cascade,
  primary key (list_id, entry_id)
);

create table if not exists my_phrases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vi text not null check (char_length(vi) between 1 and 200),
  en text,
  note text,
  link text,
  ai_suggestion jsonb,                              -- filled later by an AI job
  created_at timestamptz not null default now()
);

alter table categories enable row level security;
alter table entries    enable row level security;
alter table favorites  enable row level security;
alter table lists      enable row level security;
alter table list_items enable row level security;
alter table my_phrases enable row level security;

-- Everyone can read the dictionary. Writes happen with the service role key (your admin script), which bypasses RLS.
create policy "read categories" on categories for select using (true);
create policy "read entries"    on entries    for select using (true);

-- Each user sees and changes only their own rows.
create policy "own favorites"  on favorites  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own lists"      on lists      for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own my_phrases" on my_phrases for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own list_items" on list_items for all
  using (exists (select 1 from lists l where l.id = list_id and l.user_id = auth.uid()))
  with check (exists (select 1 from lists l where l.id = list_id and l.user_id = auth.uid()));
