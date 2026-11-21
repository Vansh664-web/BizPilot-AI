#!/usr/bin/env bash
# Apply BizPilot AI migrations to Supabase without exposing credentials.
#
# Usage:
#   chmod +x scripts/apply-migrations.sh
#   ./scripts/apply-migrations.sh
#
# Reads DATABASE_URL from the environment or server/.env (never prints it).
# No destructive SQL is executed. Both migration files use CREATE IF NOT EXISTS,
# CREATE OR REPLACE, and DROP POLICY/TRIGGER IF EXISTS only for idempotent
# rebuilds of policies/triggers. No tables, rows or data are dropped.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ENV_FILE="server/.env"
if [[ -z "${DATABASE_URL:-}" && -f "$ENV_FILE" ]]; then
  DATABASE_URL="$(grep '^DATABASE_URL=' "$ENV_FILE" | head -n 1 | cut -d= -f2- || true)"
fi

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "ERROR: DATABASE_URL is not configured."
  echo "Add this line to server/.env (do not paste it in chat):"
  echo "  DATABASE_URL=postgresql://postgres.<ref>:<password>@<host>:6543/postgres"
  echo "Find it in Supabase -> Project Settings -> Database -> Connection string (URI / Transaction pooler)."
  exit 1
fi

export PGCONNECT_TIMEOUT=15

echo "==> Applying supabase/schema.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/schema.sql

echo "==> Applying supabase/rag_migration.sql"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/rag_migration.sql

echo "==> Reloading PostgREST schema cache"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "notify pgrst, 'reload schema';" >/dev/null

echo "==> Verifying database"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -P pager=off <<'SQL'
select
  (select count(*) from information_schema.tables where table_schema = 'public') as tables,
  (select count(*) from pg_views where schemaname = 'public') as views,
  (select count(*) from pg_policies where schemaname = 'public') as policies,
  (select count(*) from pg_tables where schemaname = 'public' and rowsecurity) as rls_tables,
  (select count(*) from pg_extension where extname = 'vector') as pgvector;
select tablename from pg_tables where schemaname = 'public' order by tablename;
SQL

echo "==> Migrations completed successfully."
