#!/usr/bin/env bash
# Copies the whole Doorlink database from one server to an empty one.
#
#   read -rs SOURCE_DATABASE_URL; export SOURCE_DATABASE_URL    # paste, then Enter
#   read -rs TARGET_DATABASE_URL; export TARGET_DATABASE_URL
#   scripts/ops/copy-database.sh
#
# The source is only ever read. The target must have no tables of its own in
# the public schema, or nothing is done. The copy goes in as one step: if any
# part fails, the target is left empty. Row security is turned on in that same
# step, so the copied rows are never open to Supabase's public API.
#
# Neither address is printed. The temporary dump holds customer details: it is
# kept in a private folder and deleted at the end, whatever happens.
#
# Stop the app that writes to the source first, or late changes are missed.
# Then run: node scripts/ops/verify-copy.mjs
set -euo pipefail
cd "$(dirname "$0")/../.."
umask 077

fail() { echo "copy-database: $*" >&2; exit 1; }
[[ $# -eq 0 ]] || fail "takes no arguments. Put the addresses in SOURCE_DATABASE_URL and TARGET_DATABASE_URL."
for tool in node psql pg_dump pg_restore; do command -v "$tool" >/dev/null || fail "$tool is not installed on this machine."; done

WORK="$(node scripts/ops/pg-connection.mjs source=SOURCE_DATABASE_URL target=TARGET_DATABASE_URL)" || exit 1
trap 'rm -rf "$WORK"' EXIT
export PGSERVICEFILE="$WORK/connections"
# Nothing below may fall back to an address left in the environment.
unset PGHOST PGHOSTADDR PGPORT PGDATABASE PGUSER PGPASSWORD PGSERVICE PGOPTIONS || true

ask() { psql -X -qAt -v ON_ERROR_STOP=1 -c 'SET default_transaction_read_only = on' -c "$2" "service=$1"; }
TABLES="SELECT count(*) FROM information_schema.tables WHERE table_schema = 'public'"

echo "1/4 Checking both databases"
[[ "$(ask source "SELECT to_regclass('public.\"User\"') IS NOT NULL")" == t ]] || fail "the source does not look like a Doorlink database (it has no User table)."
FOUND="$(ask target "$TABLES")"
[[ "$FOUND" == 0 ]] || fail "the target already has $FOUND tables in its public schema. Nothing was changed. Use an empty database."
SERVER="$(ask source "SHOW server_version_num")"; TOOL="$(pg_dump --version | grep -oE '[0-9]+' | head -1)"
[[ "$TOOL" -ge $((SERVER / 10000)) ]] || fail "pg_dump is version $TOOL but the source is version $((SERVER / 10000)). Install a newer pg_dump, or run the copy in Docker (see scripts/ops/copy.Dockerfile)."
UNKNOWN="$(ask source "SELECT string_agg(extname, ', ') FROM pg_extension WHERE extname NOT IN ('plpgsql', 'btree_gist') AND extnamespace = 'public'::regnamespace")"
[[ -z "$UNKNOWN" ]] || echo "    Note: the source also has these Postgres extensions, which are not copied: $UNKNOWN"
echo "    source has $(ask source "$TABLES") tables, target is empty"

echo "2/4 Reading the source"
pg_dump --format=custom --schema=public --no-owner --no-privileges --no-comments --file="$WORK/doorlink.dump" service=source
echo "    size $(du -h "$WORK/doorlink.dump" | cut -f1)"

echo "3/4 Writing the target, in one step"
# The target already has a public schema, so leave out the line that makes one.
pg_restore --list "$WORK/doorlink.dump" | grep -vE ' SCHEMA - public ' > "$WORK/contents"
pg_restore --no-owner --no-privileges --use-list="$WORK/contents" --file="$WORK/restore.sql" "$WORK/doorlink.dump"
{
  # Needed by the no-double-booking rule; extensions are not part of the dump.
  echo 'CREATE EXTENSION IF NOT EXISTS btree_gist;'
  # Newer pg_dump versions open with a setting that older targets don't know.
  sed '1,40{/^SET transaction_timeout/d;}' "$WORK/restore.sql"
  echo
  cat prisma/rls.sql
} > "$WORK/all.sql"
psql -X -q -v ON_ERROR_STOP=1 --single-transaction -f "$WORK/all.sql" service=target >/dev/null || fail "the copy failed and was undone. The target is still empty and the source is unchanged."

echo "4/4 Done. $(ask target "$TABLES") tables copied. Now check it: node scripts/ops/verify-copy.mjs"
