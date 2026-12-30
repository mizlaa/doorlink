#!/usr/bin/env bash
# Tests the documented ways of bringing a database up to date, between
# throwaway databases it makes and removes on this machine's own Postgres:
#   1. empty, built from the migrations
#   2. made by `db:push` with this version of the code, then baselined
#   3. the same, but left stuck by a failed migration first
#
#   DATABASE_URL=postgresql://…@localhost:5432/anything scripts/ops/test-upgrade.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
BASE="${DATABASE_URL:?DATABASE_URL is not set}"; BASE="${BASE%%\?*}"
[[ "$BASE" =~ @(localhost|127\.0\.0\.1)(:[0-9]+)?/ ]] || { echo "test-upgrade: only runs against Postgres on this machine" >&2; exit 1; }
SERVER="${BASE%/*}"; ID="upgradetest_$$"; OUT="$(mktemp)"
sql() { psql -X -qAt -v ON_ERROR_STOP=1 "$SERVER/$1" -c "$2"; }
trap 'rm -f "$OUT"; for d in new pushed stuck; do psql -X -q "$SERVER/postgres" -c "DROP DATABASE IF EXISTS ${ID}_$d WITH (FORCE)" >/dev/null 2>&1; done' EXIT
use() { export DATABASE_URL="$SERVER/${ID}_$1" DIRECT_URL="$SERVER/${ID}_$1"; }
make() { sql postgres "CREATE DATABASE ${ID}_$1"; use "$1"; }
run() { "$@" >"$OUT" 2>&1 || { echo "FAILED: $*"; cat "$OUT"; exit 1; }; }
finished() {
  run npm run db:check
  local open; open="$(sql "${ID}_$1" "SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND NOT c.relrowsecurity")"
  [[ "$open" == 0 || "$open" == 1 && "$(sql "${ID}_$1" "SELECT relrowsecurity FROM pg_class WHERE relname = '_prisma_migrations'")" == f ]] || { echo "FAILED: $open tables have no row security"; exit 1; }
  echo "ok  $2"
}

make new; run npm run db:deploy; finished new "an empty database"

make pushed; run npm run db:push
run npm run db:constraints
run npx prisma migrate resolve --applied 0_init
run npm run db:deploy
finished pushed "a database made with db:push"

make stuck; run npx prisma db push --skip-generate
run npm run db:constraints
run npx prisma migrate resolve --applied 0_init
# What an older version of this code left behind: a migration that began and failed.
sql "${ID}_stuck" "INSERT INTO _prisma_migrations (id, checksum, migration_name, started_at) VALUES ('stuck', 'old', '20270101000000_legal_acceptance', now())"
if npx prisma migrate deploy >"$OUT" 2>&1 || ! grep -q P3009 "$OUT"; then echo "FAILED: expected error P3009"; cat "$OUT"; exit 1; fi
run npx prisma migrate resolve --rolled-back 20270101000000_legal_acceptance
run npm run db:deploy
finished stuck "a stuck database, after migrate resolve --rolled-back"
