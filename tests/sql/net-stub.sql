-- Stand-in for Supabase's pg_net extension: records calls instead of making HTTP requests.
create schema if not exists net;
create table if not exists net.calls (id serial primary key, url text, at timestamptz default now());
create or replace function net.http_post(url text, body jsonb default '{}'::jsonb, params jsonb default '{}'::jsonb,
  headers jsonb default '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds int default 5000)
returns bigint language sql as $$ insert into net.calls (url) values (url) returning id::bigint $$;
