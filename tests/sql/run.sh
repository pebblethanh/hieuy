#!/usr/bin/env bash
# Applies schema + migrations to a scratch database and checks cleanup, RLS and account deletion.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres tests/sql/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=hieuy_test
psql -q -d postgres -c "drop database if exists $DB" -c "create database $DB" >/dev/null
psql -q -d postgres -c "drop role if exists anon" -c "drop role if exists authenticated" >/dev/null 2>&1 || true
q() { psql -X -q -v ON_ERROR_STOP=1 -d $DB -tA "$@"; }
q -f tests/sql/supabase-shim.sql
q -f supabase/schema.sql
q -f tests/sql/test.sql
for f in supabase/migrations/*.sql; do q -f "$f"; q -f "$f"; done   # twice: must be re-runnable
fail=0
check() { if [ "$2" == "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected [$3] got [$2]"; fail=1; fi; }
A=aaaaaaaa-0000-4000-8000-000000000001; B=bbbbbbbb-0000-4000-8000-000000000002
as() { local who=$1; shift; q -c "set role authenticated; select set_config('request.jwt.claim.sub','$who',false);" -c "$@" | tail -n +2; }

check "duplicate lists merged per user" "$(q -c "select count(*) from lists where user_id='$A'")" "1"
check "other users' lists untouched" "$(q -c "select count(*) from lists where user_id='$B'")" "1"
check "items moved to the kept list" "$(q -c "select string_agg(entry_id,',' order by entry_id) from list_items where list_id='11111111-0000-4000-8000-000000000001'")" "chao-01,chao-02"
check "identical phrases deduped, different ones kept" "$(q -c "select count(*) from my_phrases where user_id='$A'")" "2"

check "RLS: user sees only own lists" "$(as $A "select count(*) from lists")" "1"
check "RLS: anon sees no lists" "$(q -c "set role anon; select count(*) from lists" | tail -1)" "0"
check "RLS: can write own review" "$(as $A "insert into review_progress(user_id,entry_id,box,due) values ('$A','chao-01',1,'2026-12-14') on conflict (user_id,entry_id) do update set box=excluded.box returning box")" "1"
out=$(as $A "insert into review_progress(user_id,entry_id,box,due) values ('$B','chao-01',1,'2026-12-14')" 2>&1 || true)
check "RLS: cannot write someone else's review" "$(grep -c 'row-level security' <<<"$out")" "1"
out=$(as $A "insert into list_items values ('11111111-0000-4000-8000-000000000003','chao-02')" 2>&1 || true)
check "RLS: cannot add to someone else's list" "$(grep -c 'row-level security' <<<"$out")" "1"
out=$(q -c "set role anon; select public.delete_my_account()" 2>&1 || true)
check "anon cannot call delete_my_account" "$(grep -c 'permission denied' <<<"$out")" "1"
as $A "select public.delete_my_account()" >/dev/null
check "delete_my_account removes the user" "$(q -c "select count(*) from auth.users where id='$A'")" "0"
check "...and all their rows" "$(q -c "select (select count(*) from lists where user_id='$A')+(select count(*) from my_phrases where user_id='$A')+(select count(*) from review_progress where user_id='$A')")" "0"
check "...and nobody else's" "$(q -c "select count(*) from lists where user_id='$B'")" "1"
exit $fail
