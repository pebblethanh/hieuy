-- Minimal stand-in for what Supabase provides, so schema + migrations can be tested on plain Postgres
-- (and served by PostgREST, which is what Supabase's REST API is).
do $$ begin if not exists (select from pg_roles where rolname = 'anon') then create role anon nologin; end if; end $$;
do $$ begin if not exists (select from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if; end $$;
create schema auth;
create table auth.users (id uuid primary key, email text);
-- Same definition Supabase uses: the user id comes from the JWT the request carried.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant execute on functions to anon, authenticated;
-- Supabase keeps extensions in the "extensions" schema, usable by every role.
create schema if not exists extensions;
grant usage on schema extensions to anon, authenticated;
