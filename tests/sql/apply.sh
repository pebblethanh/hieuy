#!/usr/bin/env bash
# Creates database $1 the way Supabase would have it: auth/pg_net stand-ins, schema, migrations.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=$1
psql -q -d postgres -c "drop database if exists $DB with (force)" -c "create database $DB" >/dev/null
q() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@" 2>&1 | grep -v NOTICE || true; }
q -f tests/sql/supabase-shim.sql
q -f tests/sql/net-stub.sql
q -f supabase/schema.sql
[ -n "${BEFORE_MIGRATIONS:-}" ] && q -f "$BEFORE_MIGRATIONS"
for pass in 1 ${TWICE:+2}; do
  for f in supabase/migrations/*.sql; do
    # pg_net can't be installed on plain Postgres; net-stub.sql stands in for it
    sed '/create extension if not exists pg_net/d' "$f" | psql -X -q -v ON_ERROR_STOP=1 -d "$DB" 2>&1 | grep -v NOTICE || true
  done
done
