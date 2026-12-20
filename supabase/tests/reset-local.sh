#!/usr/bin/env bash
# TEST ONLY: rebuilds a local Postgres database with the Supabase emulation + migrations + seed.
set -euo pipefail
cd "$(dirname "$0")/../.."
DB=${DB:-portfolio_test}
[ -n "${SKIP_BUILD:-}" ] || node supabase/seed/build.mjs
psql -q -v ON_ERROR_STOP=1 -d postgres -c "drop database if exists $DB" -c "create database $DB"
# the tests run on the sample seed, so the migrations that only add Janna's real content are skipped
CONTENT_ONLY='_archive_project.sql|_dive_hurghada_trips.sql|_live_sites.sql|_profile_portrait.sql'
for f in supabase/tests/emulate-supabase.sql supabase/migrations/*.sql supabase/seed.sql; do
  if [[ "$f" =~ ($CONTENT_ONLY)$ ]]; then continue; fi
  psql -q -v ON_ERROR_STOP=1 -d "$DB" -f "$f"
done
echo "local database $DB ready"
