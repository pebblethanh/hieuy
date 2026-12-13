-- HieuY: rebuild the site when the dictionary changes in Supabase. Run once in SQL Editor.
--
-- Then give it your Vercel deploy hook (Vercel → Project → Settings → Git → Deploy Hooks →
-- create one for branch "main" → copy the URL) by running, with your URL:
--
--   insert into private.settings (key, value) values ('deploy_hook_url', 'https://api.vercel.com/v1/integrations/deploy/...')
--   on conflict (key) do update set value = excluded.value;
--
-- The URL lives in the "private" schema, which the website's API cannot read. Anyone with the
-- URL can trigger deploys, so don't put it in the code.
-- One save in the Table Editor, or one CSV import, triggers one rebuild (about a minute).

begin;

create extension if not exists pg_net with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
create table if not exists private.settings (key text primary key, value text not null);
revoke all on private.settings from public;
do $$ begin
  if exists (select from pg_roles where rolname = 'anon') then execute 'revoke all on schema private from anon, authenticated'; end if;
end $$;

create or replace function private.request_rebuild() returns trigger
language plpgsql security definer set search_path = '' as $$
declare url text;
begin
  select value into url from private.settings where key = 'deploy_hook_url';
  if url is not null and url like 'https://%' then
    perform net.http_post(url := url, body := '{}'::jsonb);
  end if;
  return null;
end $$;

drop trigger if exists rebuild_site on entries;
create trigger rebuild_site after insert or update or delete on entries
  for each statement execute function private.request_rebuild();
drop trigger if exists rebuild_site on categories;
create trigger rebuild_site after insert or update or delete on categories
  for each statement execute function private.request_rebuild();

commit;
