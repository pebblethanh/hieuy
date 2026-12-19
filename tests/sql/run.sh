#!/usr/bin/env bash
# Applies schema + migrations (twice: they must be re-runnable) to a scratch database and checks
# cleanup, row-level security, account deletion, slugs and the rebuild trigger.
# Usage: PGHOST=... PGPORT=... PGUSER=postgres tests/sql/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=hieuy_test
TWICE=1 BEFORE_MIGRATIONS=tests/sql/test.sql tests/sql/apply.sh $DB
q() { psql -X -q -v ON_ERROR_STOP=1 -d $DB -tA "$@"; }
fail=0
check() { if [ "$2" == "$3" ]; then echo "ok   $1"; else echo "FAIL $1: expected [$3] got [$2]"; fail=1; fi; }
A=aaaaaaaa-0000-4000-8000-000000000001; B=bbbbbbbb-0000-4000-8000-000000000002
as() { local who=$1; shift; q -c "set role authenticated; select set_config('request.jwt.claim.sub','$who',false);" -c "$@" | tail -n +2; }

check "duplicate lists merged per user" "$(q -c "select count(*) from lists where user_id='$A'")" "1"
check "other users' lists untouched" "$(q -c "select count(*) from lists where user_id='$B'")" "1"
check "items moved to the kept list" "$(q -c "select string_agg(entry_id,',' order by entry_id) from list_items where list_id='11111111-0000-4000-8000-000000000001'")" "chao-01,chao-02"
check "identical phrases deduped, different ones kept" "$(q -c "select count(*) from my_phrases where user_id='$A'")" "2"

check "content: existing entry text kept, not overwritten" "$(q -c "select en from entries where id='chao-01'")" "Hi"
check "content: existing entry gets slug from the old file" "$(q -c "select slug from entries where id='chao-01'")" "hows-it-going"
check "content: existing entry gets IPA" "$(q -c "select ipa is not null from entries where id='chao-01'")" "t"
# Every entry in the test fixture (what Supabase should hold after all migrations), each with a slug.
check "content: all entries present with slugs" "$(q -c "select count(*) from entries where slug ~ '^[a-z0-9-]+\$'")" "$(node -p 'require("./tests/fixtures/phrases.json").entries.length')"
check "collections: a set keeps its words, a pattern has no IPA" "$(q -c "select jsonb_array_length(items) || ',' || (select (ipa is null)::text from entries where id='cautruc-01') from entries where id='denham-01'")" "2,true"
check "collections: topic phrase tagged into a collection" "$(q -c "select array_to_string(cols, ',') from entries where id='mxh-18'")" "tienglong/khen"
check "everyday: new topics added, everyday life first" "$(q -c "select string_agg(id, ',' order by sort) from (select * from categories order by sort limit 3) c")" "doithuong,phanung,mxh"
check "everyday: new entry has its Vietnamese alternatives" "$(q -c "select 'toang' = any(vi_alts) from entries where id='mxh-02'")" "t"
check "everyday: existing entry gets alternatives" "$(q -c "select 'bận quá' = any(vi_alts) from entries where id='congso-06'")" "t"
check "everyday: wording fix applied where text was original" "$(q -c "select vi from entries where id='camon-03'")" "Lỗi của mình."
check "everyday: formality fix applied" "$(q -c "select register from entries where id='khen-06'")" "2"
check "everyday: triggers are back on afterwards" "$(q -c "select count(*) from pg_trigger where tgrelid='entries'::regclass and tgenabled='D'")" "0"
check "content: slugify handles Vietnamese and punctuation" "$(q -c "select public.hieuy_slugify('Đồng ý, nhé!')")" "dong-y-nhe"
q -c "insert into entries (id,category_id,kind,register,en,vi,use_note,examples) values ('cafe-90','cafe','c',2,'Can I pay by card?','Trả thẻ được không?','x','[[\"a\",\"b\"]]')"
check "content: new entry gets a slug automatically" "$(q -c "select slug from entries where id='cafe-90'")" "can-i-pay-by-card"
q -c "insert into entries (id,category_id,kind,register,en,vi,use_note,examples) values ('cafe-91','cafe','c',2,'Can I pay by card!','Trả thẻ?','x','[[\"a\",\"b\"]]')"
check "content: clashing slug gets a number" "$(q -c "select slug from entries where id='cafe-91'")" "can-i-pay-by-card-2"
q -c "update entries set en='May I pay by card?' where id='cafe-90'"
check "content: editing the English keeps the page address" "$(q -c "select slug from entries where id='cafe-90'")" "can-i-pay-by-card"
out=$(q -c "update entries set slug='Bad Slug' where id='cafe-90'" 2>&1 || true)
check "content: malformed slug refused" "$(grep -c 'entries_slug_format' <<<"$out")" "1"
out=$(q -c "set role anon; insert into entries (id,category_id,kind,register,en,vi,use_note,examples) values ('x-1','cafe','c',1,'x','x','x','[[\"a\",\"b\"]]')" 2>&1 || true)
check "content: the public cannot write entries" "$(grep -c 'row-level security' <<<"$out")" "1"

q -c "delete from net.calls"
q -c "update entries set sort = sort where category_id='cafe'"
check "rebuild: nothing sent before a deploy hook is set" "$(q -c "select count(*) from net.calls")" "0"
q -c "insert into private.settings values ('deploy_hook_url','https://api.vercel.com/v1/integrations/deploy/test')"
q -c "update entries set sort = sort where category_id='cafe'"
check "rebuild: one call for a 12-row edit" "$(q -c "select count(*) from net.calls")" "1"
q -c "update categories set name = name where id='cafe'"
check "rebuild: category edits rebuild too" "$(q -c "select count(*) from net.calls")" "2"
q -c "update entries set vi='Lỗi tại tôi.' where id='dongy-01'; update entries set vi_alts='{}' where id='nhan-01'; update entries set vi_alts='{riêng}' where id='nhan-03'"
q -c "delete from net.calls"
psql -X -q -v ON_ERROR_STOP=1 -d $DB -f supabase/migrations/20261215_everyday_content.sql 2>&1 | grep -v NOTICE || true
check "rebuild: the everyday-content migration rebuilds once, not per statement" "$(q -c "select count(*) from net.calls")" "1"
check "everyday: re-running keeps text you edited" "$(q -c "select vi from entries where id='dongy-01'")" "Lỗi tại tôi."
check "everyday: re-running keeps alternatives you set" "$(q -c "select array_to_string(vi_alts,',') from entries where id='nhan-03'")" "riêng"
check "everyday: re-running fills alternatives that are empty" "$(q -c "select 'ok' = any(vi_alts) from entries where id='nhan-01'")" "t"
out=$(q -c "set role anon; select * from private.settings" 2>&1 || true)
check "rebuild: the public cannot read the deploy hook URL" "$(grep -c 'permission denied' <<<"$out")" "1"

check "RLS: user sees only own lists" "$(as $A "select count(*) from lists")" "1"
check "RLS: anon sees no lists" "$(q -c "set role anon; select count(*) from lists" | tail -1)" "0"
check "RLS: can write own review" "$(as $A "insert into review_progress(user_id,entry_id,box,due) values ('$A','chao-01',1,'2026-12-14') on conflict (user_id,entry_id) do update set box=excluded.box returning box")" "1"
out=$(as $A "insert into review_progress(user_id,entry_id,box,due) values ('$B','chao-01',1,'2026-12-14')" 2>&1 || true)
check "RLS: cannot write someone else's review" "$(grep -c 'row-level security' <<<"$out")" "1"
out=$(as $A "insert into list_items values ('11111111-0000-4000-8000-000000000003','chao-02')" 2>&1 || true)
check "RLS: cannot add to someone else's list" "$(grep -c 'row-level security' <<<"$out")" "1"
check "stats: can write own row" "$(as $A "insert into learning_stats(user_id,days,goal,best,set_at) values ('$A','{\"2026-12-19\":12}',50,3,1) on conflict (user_id) do update set goal=excluded.goal returning goal")" "50"
check "stats: upsert again updates it" "$(as $A "insert into learning_stats(user_id,days,goal) values ('$A','{}',100) on conflict (user_id) do update set goal=excluded.goal returning goal")" "100"
out=$(as $A "insert into learning_stats(user_id) values ('$B')" 2>&1 || true)
check "stats: cannot write someone else's row" "$(grep -c 'row-level security' <<<"$out")" "1"
q -c "insert into learning_stats(user_id,best) values ('$B',7)"
check "stats: cannot read someone else's row" "$(as $A "select count(*) from learning_stats")" "1"
check "stats: anon reads nothing" "$(q -c "set role anon; select count(*) from learning_stats" | tail -1)" "0"
out=$(as $A "update learning_stats set goal=30" 2>&1 || true)
check "stats: odd goal refused" "$(grep -c 'learning_stats_goal' <<<"$out")" "1"
out=$(as $A "update learning_stats set days='[]'" 2>&1 || true)
check "stats: days must be an object" "$(grep -c 'learning_stats_days_shape' <<<"$out")" "1"
out=$(q -c "set role anon; select public.delete_my_account()" 2>&1 || true)
check "anon cannot call delete_my_account" "$(grep -c 'permission denied' <<<"$out")" "1"
as $A "select public.delete_my_account()" >/dev/null
check "delete_my_account removes the user" "$(q -c "select count(*) from auth.users where id='$A'")" "0"
check "...and all their rows" "$(q -c "select (select count(*) from lists where user_id='$A')+(select count(*) from my_phrases where user_id='$A')+(select count(*) from review_progress where user_id='$A')+(select count(*) from learning_stats where user_id='$A')")" "0"
check "...and nobody else's" "$(q -c "select (select count(*) from lists where user_id='$B')+(select count(*) from learning_stats where user_id='$B')")" "2"
exit $fail
