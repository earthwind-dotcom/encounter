#!/usr/bin/env bash
# Nightly encrypted backup of the Encounter production Postgres (F217). See docs/OPS.md.
#
# pg_dump --format=custom | age -R <recipients>  ->  $BACKUP_DIR/daily/encounter-YYYY-MM-DD.dump.age
# Sundays (or the first run of an ISO week) also copy it to weekly/encounter-YYYY-Www.dump.age.
# Keeps the newest 14 daily and 8 weekly copies. The plaintext dump never touches the disk.
#
# The production Postgres has no public address, so pg_dump runs inside its own container over
# `railway ssh`, and its output streams back here. The container also sends a SHA-256 of what it
# dumped; a copy that doesn't match (a dropped connection) is thrown away.
#
# Settings (environment, all optional):
#   BACKUP_DIR           default ~/Backups/encounter
#   AGE_RECIPIENTS_FILE  default ~/.config/encounter-backup/recipients.txt (age public key(s))
#   KEEP_DAILY / KEEP_WEEKLY  default 14 / 8
#   RAILWAY_PROJECT / RAILWAY_ENVIRONMENT / RAILWAY_DB_SERVICE  which database (defaults below)
#   BACKUP_DATABASE_URL  only for testing: dump this URL with a local pg_dump instead.
set -euo pipefail
umask 077

# launchd starts with a bare PATH; libpq from Homebrew is keg-only.
export PATH="/opt/homebrew/opt/libpq/bin:/usr/local/opt/libpq/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"

BACKUP_DIR="${BACKUP_DIR:-$HOME/Backups/encounter}"
RECIPIENTS="${AGE_RECIPIENTS_FILE:-$HOME/.config/encounter-backup/recipients.txt}"
KEEP_DAILY="${KEEP_DAILY:-14}"
KEEP_WEEKLY="${KEEP_WEEKLY:-8}"
TODAY="${BACKUP_DATE:-$(date +%Y-%m-%d)}"

log() { printf '%s %s\n' "$(date '+%Y-%m-%dT%H:%M:%S')" "$*"; }
die() { log "ERROR: $*"; exit 1; }

if [ -n "${BACKUP_DATABASE_URL:-}" ]; then need="age pg_dump"; else need="age railway shasum jq"; fi
for bin in $need; do
  command -v "$bin" >/dev/null || die "$bin not found (see docs/OPS.md)"
done
[ -s "$RECIPIENTS" ] || die "age recipients file missing or empty: $RECIPIENTS (see docs/OPS.md)"

PROJECT="${RAILWAY_PROJECT:-4cc7ccd6-36b9-42df-a182-9e0a8853ab2e}"
ENVIRONMENT="${RAILWAY_ENVIRONMENT:-production}"
SERVICE="${RAILWAY_DB_SERVICE:-Postgres}"

# Runs in the database's container: the dump on stdout, then its SHA-256 on stderr.
# The current password arrives as the first line on stdin. The container's own PGPASSWORD is only
# as new as its last start, so after a password change it is the old one until a restart.
# --no-owner/--no-acl so the dump restores into any throwaway Postgres.
REMOTE='set -o pipefail; IFS= read -r PGPASSWORD; export PGPASSWORD; exec 3>&1; sum=$(pg_dump --format=custom --no-owner --no-acl -U "$POSTGRES_USER" -d "$POSTGRES_DB" | tee /dev/fd/3 | sha256sum) || exit 1; echo "dump-sha256 ${sum%% *}" >&2'

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"
out="$BACKUP_DIR/daily/encounter-$TODAY.dump.age"
tmp="$out.partial"
work="$(mktemp -d "${TMPDIR:-/tmp}/encounter-backup.XXXXXX")" # holds messages and a checksum, never data
trap 'rm -rf "$tmp" "$work"' EXIT

log "dumping to $out"
if [ -n "${BACKUP_DATABASE_URL:-}" ]; then
  pg_dump --format=custom --no-owner --no-acl --dbname="$BACKUP_DATABASE_URL" | age -R "$RECIPIENTS" -o "$tmp"
else
  # Held in memory only: never printed, never on a command line, never on the disk.
  password="$(railway variable list -p "$PROJECT" -e "$ENVIRONMENT" -s "$SERVICE" --json 2>"$work/err" \
    | jq -r '.POSTGRES_PASSWORD // empty')" || { cat "$work/err" >&2; die "could not read the database settings from Railway"; }
  [ -n "$password" ] || die "Railway has no POSTGRES_PASSWORD for $SERVICE"
  mkfifo "$work/copy"
  shasum -a 256 <"$work/copy" >"$work/local" &
  hasher=$!
  if ! printf '%s\n' "$password" \
    | railway ssh -p "$PROJECT" -e "$ENVIRONMENT" -s "$SERVICE" -- "bash -c '$REMOTE'" 2>"$work/err" \
    | tee "$work/copy" | age -R "$RECIPIENTS" -o "$tmp"; then
    cat "$work/err" >&2
    die "the dump did not finish; keeping the previous copies"
  fi
  wait "$hasher"
  want="$(awk '/^dump-sha256 /{print $2}' "$work/err" | tr -d '\r')"
  got="$(awk '{print $1}' "$work/local")"
  [ -n "$want" ] && [ "$want" = "$got" ] || { cat "$work/err" >&2; die "the dump arrived incomplete (checksum mismatch); keeping the previous copies"; }
fi
size=$(wc -c <"$tmp" | tr -d ' ')
[ "$size" -gt 1024 ] || die "encrypted dump is only $size bytes; keeping the previous copies"
chmod 600 "$tmp"
mv -f "$tmp" "$out"
log "wrote $out ($size bytes)"

week="$(date -j -f %Y-%m-%d "$TODAY" +%G-W%V 2>/dev/null || date -d "$TODAY" +%G-W%V)"
weekly="$BACKUP_DIR/weekly/encounter-$week.dump.age"
dow="$(date -j -f %Y-%m-%d "$TODAY" +%u 2>/dev/null || date -d "$TODAY" +%u)"
if [ "$dow" = 7 ] || [ ! -e "$weekly" ]; then
  cp -f "$out" "$weekly"
  log "weekly copy $weekly"
fi

# Keep the newest $2 copies in $1. Names sort by date, so the oldest come first.
# (BSD head has no negative counts, so count instead.)
prune() {
  local dir=$1 keep=$2 files n
  files=$(ls -1 "$dir"/encounter-*.dump.age 2>/dev/null | sort || true)
  n=$(printf '%s' "$files" | grep -c . || true)
  if [ "$n" -gt "$keep" ]; then
    printf '%s\n' "$files" | head -n $((n - keep)) | while read -r f; do rm -f "$f" && log "pruned $f"; done
  fi
}
prune "$BACKUP_DIR/daily" "$KEEP_DAILY"
prune "$BACKUP_DIR/weekly" "$KEEP_WEEKLY"
log "done"
