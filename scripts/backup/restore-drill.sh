#!/usr/bin/env bash
# Restore drill (F217): decrypt the newest backup, restore it into a throwaway local Postgres,
# and print the row count of every table. Nothing touches production. See docs/OPS.md.
#
# By default the throwaway Postgres is a Docker container (removed afterwards). To use a
# Postgres you already run, set RESTORE_DATABASE_URL to an EMPTY scratch database instead
# (needs pg_restore and psql: brew install libpq).
#
# The key tables (users, notes, notebook_entries, conversation_requests) must not have fewer
# rows than at the last passing drill, recorded in $BACKUP_DIR/drill-counts.tsv. Exit codes:
# 0 pass, 1 error, 2 restored but a key table shrank.
#
# Settings: BACKUP_DIR (~/Backups/encounter), AGE_IDENTITY_FILE
# (~/.config/encounter-backup/identity.txt), PG_IMAGE (postgres:18), BACKUP_FILE (a specific
# .dump.age instead of the newest), RESTORE_DATABASE_URL.
set -euo pipefail
umask 077
export PATH="/opt/homebrew/opt/libpq/bin:/usr/local/opt/libpq/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

BACKUP_DIR="${BACKUP_DIR:-$HOME/Backups/encounter}"
IDENTITY="${AGE_IDENTITY_FILE:-$HOME/.config/encounter-backup/identity.txt}"
PG_IMAGE="${PG_IMAGE:-postgres:18}"
KEY_TABLES="users notes notebook_entries conversation_requests"

die() { echo "ERROR: $*" >&2; exit 1; }
command -v age >/dev/null || die "age not found. Install with: brew install age"
[ -s "$IDENTITY" ] || die "age identity (private key) not found: $IDENTITY"

src="${BACKUP_FILE:-$(ls -1t "$BACKUP_DIR"/daily/*.dump.age "$BACKUP_DIR"/weekly/*.dump.age 2>/dev/null | head -n 1 || true)}"
[ -n "$src" ] && [ -f "$src" ] || die "no backup found in $BACKUP_DIR/daily or weekly"
echo "Backup:  $src"

work="$(mktemp -d "${TMPDIR:-/tmp}/encounter-drill.XXXXXX")"
container=""
cleanup() {
  rm -rf "$work"
  if [ -n "$container" ]; then docker rm -f "$container" >/dev/null 2>&1 || true; fi
}
trap cleanup EXIT

age -d -i "$IDENTITY" -o "$work/drill.dump" "$src"
echo "Decrypted $(wc -c <"$work/drill.dump" | tr -d ' ') bytes"

COUNT_SQL="SELECT table_name || E'\t' || (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;"

if [ -n "${RESTORE_DATABASE_URL:-}" ]; then
  echo "Target:  RESTORE_DATABASE_URL (must be an empty scratch database)"
  pg_restore --no-owner --no-acl --exit-on-error --dbname="$RESTORE_DATABASE_URL" "$work/drill.dump"
  counts="$(psql "$RESTORE_DATABASE_URL" -XAtq -c "$COUNT_SQL")"
else
  command -v docker >/dev/null || die "docker not found; start Docker Desktop or set RESTORE_DATABASE_URL"
  container="encounter-drill-$$"
  echo "Target:  throwaway container $container ($PG_IMAGE)"
  docker run -d --rm --name "$container" -e POSTGRES_PASSWORD=drill -e POSTGRES_DB=drill "$PG_IMAGE" >/dev/null
  for _ in $(seq 1 60); do
    docker exec "$container" pg_isready -U postgres -d drill -q 2>/dev/null && break
    sleep 1
  done
  # pg_isready can pass during the image's init restart; confirm with a real query.
  for _ in $(seq 1 30); do
    docker exec "$container" psql -U postgres -d drill -XAtqc 'select 1' >/dev/null 2>&1 && break
    sleep 1
  done
  docker cp "$work/drill.dump" "$container:/tmp/drill.dump" >/dev/null
  docker exec "$container" pg_restore -U postgres --no-owner --no-acl --exit-on-error -d drill /tmp/drill.dump
  counts="$(docker exec "$container" psql -U postgres -d drill -XAtq -c "$COUNT_SQL")"
fi

[ -n "$counts" ] || die "restore produced no tables"
echo
printf '%-28s %10s\n' TABLE ROWS
printf '%s\n' "$counts" | awk -F'\t' '{ printf "%-28s %10s\n", $1, $2 }'
echo

record="$BACKUP_DIR/drill-counts.tsv"
status=0
for t in $KEY_TABLES; do
  now="$(printf '%s\n' "$counts" | awk -F'\t' -v t="$t" '$1 == t { print $2 }')"
  [ -n "$now" ] || { echo "MISSING key table: $t"; status=2; continue; }
  if [ -f "$record" ]; then
    before="$(awk -F'\t' -v t="$t" '$1 == t { print $2 }' "$record")"
    if [ -n "$before" ] && [ "$now" -lt "$before" ]; then
      echo "SHRANK: $t has $now rows, last passing drill had $before"
      status=2
    fi
  fi
done

if [ "$status" = 0 ]; then
  mkdir -p "$BACKUP_DIR"
  printf '%s\n' "$counts" >"$record"
  echo "PASS: restore drill OK ($(date '+%Y-%m-%d %H:%M')); counts saved to $record"
else
  echo "FAIL: see above. $record was left as it was."
fi
exit "$status"
