#!/usr/bin/env bash
# Fresh database for tests/remote.int.test.js and for building the site against a local
# PostgREST: schema + migrations (which include the dictionary) + two users. Serve it with
# PostgREST (db-anon-role "anon", jwt-secret as in the test) under /rest/v1, then
#   SUPABASE_TEST_URL=http://host:port npx vitest run tests/remote.int.test.js
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${1:-hieuy_it}
psql -q -d postgres -c "do \$\$begin if not exists (select from pg_roles where rolname='authenticator') then create role authenticator login noinherit; end if; end\$\$" >/dev/null
tests/sql/apply.sh "$DB"
psql -q -d postgres -c "grant anon, authenticated to authenticator" 2>/dev/null
psql -X -q -v ON_ERROR_STOP=1 -d "$DB" -c "insert into auth.users values ('aaaaaaaa-0000-4000-8000-000000000001',null),('bbbbbbbb-0000-4000-8000-000000000002',null)"
echo "database $DB ready"
