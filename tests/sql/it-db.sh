#!/usr/bin/env bash
# Fresh database for tests/remote.int.test.js: Supabase stand-in + schema + migrations + entries
# + two users. Serve it with PostgREST (db-anon-role "anon", jwt-secret as in the test) under
# /rest/v1, then: SUPABASE_TEST_URL=http://host:port npx vitest run tests/remote.int.test.js
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${1:-hieuy_it}
psql -q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB" >/dev/null
psql -q -d postgres -c "do \$\$begin if not exists (select from pg_roles where rolname='authenticator') then create role authenticator login noinherit; end if; end\$\$" >/dev/null
q() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
q -f tests/sql/supabase-shim.sql
psql -q -d postgres -c "grant anon, authenticated to authenticator" >/dev/null
q -f supabase/schema.sql
for f in supabase/migrations/*.sql; do q -f "$f" 2>&1 | grep -v NOTICE || true; done
node -e '
const d = require("./data/phrases.json"), s = (x) => "'"'"'" + String(x).replace(/'"'"'/g, "'"'"''"'"'") + "'"'"'";
console.log(d.categories.map((c, i) => `insert into categories values (${s(c.id)},${s(c.name)},${i});`).join("\n"));
console.log(d.entries.map((e) => `insert into entries (id,category_id,kind,register,en,vi,use_note) values (${s(e.id)},${s(e.c)},${s(e.t)},${e.r},${s(e.en)},${s(e.vi)},${s(e.use)});`).join("\n"));
console.log("insert into auth.users values (" + s("aaaaaaaa-0000-4000-8000-000000000001") + ",null),(" + s("bbbbbbbb-0000-4000-8000-000000000002") + ",null);");
' | q
echo "database $DB ready"
