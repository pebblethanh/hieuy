-- HieuY: production update. Run once in Supabase → SQL Editor on the existing project.
-- Safe to run more than once.
--
-- 1. Cleans up duplicate lists / "Câu của tôi" rows created by the old sign-in sync bug.
-- 2. Adds review_progress (spaced-repetition state, synced across devices).
-- 3. Adds delete_my_account(), so people can delete their account from the site.

begin;

-- 1a. Duplicate lists: same owner + same name (ignoring case/spaces). Keep the oldest,
--     move every item into it, delete the rest.
with ranked as (
  select id, user_id, lower(btrim(name)) as k,
         first_value(id) over (partition by user_id, lower(btrim(name)) order by created_at, id) as keep_id
  from lists
), dups as (
  select id, keep_id from ranked where id <> keep_id
)
insert into list_items (list_id, entry_id)
select d.keep_id, li.entry_id from list_items li join dups d on d.id = li.list_id
on conflict do nothing;

delete from lists l
using (
  select id from (
    select id, row_number() over (partition by user_id, lower(btrim(name)) order by created_at, id) as rn from lists
  ) x where rn > 1
) d
where l.id = d.id;

-- 1b. Duplicate "Câu của tôi": identical text for the same owner. Keep the oldest.
delete from my_phrases m
using (
  select id from (
    select id, row_number() over (
      partition by user_id, vi, coalesce(en, ''), coalesce(note, ''), coalesce(link, '')
      order by created_at, id) as rn
    from my_phrases
  ) x where rn > 1
) d
where m.id = d.id;

-- 2. Review progress.
create table if not exists review_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id text not null references entries(id) on delete cascade,
  box smallint not null check (box between 0 and 5),
  due date not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, entry_id)
);
alter table review_progress enable row level security;
drop policy if exists "own review_progress" on review_progress;
create policy "own review_progress" on review_progress for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Length limits the site already enforces, now also on the server.
alter table my_phrases drop constraint if exists my_phrases_en_len;
alter table my_phrases add constraint my_phrases_en_len check (en is null or char_length(en) <= 200) not valid;
alter table my_phrases drop constraint if exists my_phrases_note_len;
alter table my_phrases add constraint my_phrases_note_len check (note is null or char_length(note) <= 300) not valid;
alter table my_phrases drop constraint if exists my_phrases_link_len;
alter table my_phrases add constraint my_phrases_link_len check (link is null or char_length(link) <= 500) not valid;

-- 3. Account deletion. Deleting the auth user cascades to favorites, lists, list_items,
--    my_phrases and review_progress.
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;
revoke all on function public.delete_my_account() from public;
revoke all on function public.delete_my_account() from anon;
grant execute on function public.delete_my_account() to authenticated;

commit;
