#!/usr/bin/env bash
# Tests copy-database.sh and verify-copy.mjs for real, between throwaway
# databases it makes and removes on this machine's own Postgres.
#
#   DATABASE_URL=postgresql://…@localhost:5432/anything scripts/ops/test-copy.sh
#
# With FILL_FROM_DATABASE=1 the test copy starts from that database's own
# contents (read only); otherwise from the migrations and a few made-up rows.
set -euo pipefail
cd "$(dirname "$0")/../.."
BASE="${DATABASE_URL:?DATABASE_URL is not set}"; BASE="${BASE%%\?*}"
[[ "$BASE" =~ @(localhost|127\.0\.0\.1)(:[0-9]+)?/ ]] || { echo "test-copy: only runs against Postgres on this machine" >&2; exit 1; }
SERVER="${BASE%/*}"; ID="copytest_$$"
sql() { psql -X -qAt -v ON_ERROR_STOP=1 "$SERVER/$1" -c "$2"; }
trap 'for d in a b; do psql -X -q "$SERVER/postgres" -c "DROP DATABASE IF EXISTS ${ID}_$d WITH (FORCE)" >/dev/null 2>&1; done' EXIT
sql postgres "CREATE DATABASE ${ID}_a"; sql postgres "CREATE DATABASE ${ID}_b"

if [[ "${FILL_FROM_DATABASE:-}" == 1 ]]; then
  pg_dump --no-owner --no-privileges "$BASE" | psql -X -q -v ON_ERROR_STOP=1 "$SERVER/${ID}_a" >/dev/null
else
  DATABASE_URL="$SERVER/${ID}_a" DIRECT_URL="$SERVER/${ID}_a" npx prisma migrate deploy >/dev/null
  sql "${ID}_a" "INSERT INTO \"User\" (id, email, name, role, \"updatedAt\") SELECT 'u' || n, 'person' || n || '@example.test', E'O''Brien \"' || n || E'\"\n\\\\ é 門', 'CUSTOMER', now() FROM generate_series(1, 500) n"
fi
# A counter, so that part of the check has something to look at.
sql "${ID}_a" "CREATE SEQUENCE copy_test_counter; SELECT nextval('copy_test_counter') FROM generate_series(1, 7)" >/dev/null

export SOURCE_DATABASE_URL="$SERVER/${ID}_a" TARGET_DATABASE_URL="$SERVER/${ID}_b"
OUT="$(mktemp)"; trap 'rm -f "$OUT"; for d in a b; do psql -X -q "$SERVER/postgres" -c "DROP DATABASE IF EXISTS ${ID}_$d WITH (FORCE)" >/dev/null 2>&1; done' EXIT
passes() { local what="$1"; shift; "$@" >"$OUT" 2>&1 || { echo "FAILED: $what"; cat "$OUT"; exit 1; }; quiet; echo "ok  $what"; }
refuses() { local what="$1" words="$2"; shift 2; if "$@" >"$OUT" 2>&1; then echo "FAILED (went ahead): $what"; cat "$OUT"; exit 1; fi
  grep -q "$words" "$OUT" || { echo "FAILED (wrong reason): $what"; cat "$OUT"; exit 1; }; quiet; echo "ok  $what"; }
quiet() { if grep -qE 'postgres(ql)?://' "$OUT"; then echo "FAILED: an address was printed"; exit 1; fi; }
COPY=scripts/ops/copy-database.sh; VERIFY=(node scripts/ops/verify-copy.mjs)
BEFORE="$(pg_dump "$SOURCE_DATABASE_URL" | grep -vE '^\\(un)?restrict' | md5sum)"

refuses "stops when an address is missing" "SOURCE_DATABASE_URL is not set" env -u SOURCE_DATABASE_URL "$COPY"
refuses "stops when an address is given as an argument" "takes no arguments" "$COPY" "$SOURCE_DATABASE_URL"
refuses "stops when the source is not Doorlink" "no User table" env SOURCE_DATABASE_URL="$TARGET_DATABASE_URL" "$COPY"
refuses "stops when both are the same database" "already has" env TARGET_DATABASE_URL="$SOURCE_DATABASE_URL" "$COPY"
refuses "an empty target is not mistaken for a copy" "Do not switch over" "${VERIFY[@]}"

# A clash halfway through (this type exists already) must leave nothing behind.
sql "${ID}_b" 'CREATE TYPE "Role" AS ENUM ('"'x'"')'
refuses "a copy that fails is undone" "still empty" "$COPY"
[[ "$(sql "${ID}_b" "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")" == 0 ]] || { echo "FAILED: half a copy was left behind"; exit 1; }
sql "${ID}_b" 'DROP TYPE "Role"'

passes "copies into an empty database" "$COPY"
passes "the copy matches" "${VERIFY[@]}"; grep -E "Contents|Rules|Counters|Row security" "$OUT" | sed 's/^/      /'
refuses "will not write over an existing copy" "Nothing was changed" "$COPY"

sql "${ID}_b" "UPDATE \"User\" SET name = name || '.' WHERE id = (SELECT min(id) FROM \"User\")"
refuses "one changed letter is noticed" "contents differ" "${VERIFY[@]}"
sql "${ID}_b" "UPDATE \"User\" SET name = left(name, -1) WHERE id = (SELECT min(id) FROM \"User\")"
sql "${ID}_b" 'ALTER TABLE "Appointment" DROP CONSTRAINT "Appointment_no_technician_overlap"'
refuses "a missing rule is noticed" "DIFFERENT  Rules" "${VERIFY[@]}"
sql "${ID}_b" "SELECT nextval('copy_test_counter')" >/dev/null
refuses "a counter out of step is noticed" "DIFFERENT  Counters" "${VERIFY[@]}"
sql "${ID}_b" 'ALTER TABLE "User" DISABLE ROW LEVEL SECURITY'
refuses "a table left open is noticed" "1 tables in the target have no row security" "${VERIFY[@]}"

[[ "$BEFORE" == "$(pg_dump "$SOURCE_DATABASE_URL" | grep -vE '^\\(un)?restrict' | md5sum)" ]] || { echo "FAILED: the source changed"; exit 1; }
echo "ok  the source was not changed by any of this"
