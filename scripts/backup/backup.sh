#!/usr/bin/env bash
# Nightly encrypted backup of the Encounter production Postgres (F217). See docs/OPS.md.
#
# pg_dump --format=custom | age -R <recipients>  ->  $BACKUP_DIR/daily/encounter-YYYY-MM-DD.dump.age
# Sundays (or the first run of an ISO week) also copy it to weekly/encounter-YYYY-Www.dump.age.
# Keeps the newest 14 daily and 8 weekly copies. The plaintext dump never touches the disk.
#
# Settings (environment, all optional):
#   BACKUP_DIR           default ~/Backups/encounter
#   AGE_RECIPIENTS_FILE  default ~/.config/encounter-backup/recipients.txt (age public key(s))
#   KEEP_DAILY / KEEP_WEEKLY  default 14 / 8
#   BACKUP_DATABASE_URL  only for testing; normally the URL is read from the macOS Keychain item
#                        "encounter-database-url" (account "encounter").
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

for bin in pg_dump age; do
  command -v "$bin" >/dev/null || die "$bin not found. Install with: brew install age libpq"
done
[ -s "$RECIPIENTS" ] || die "age recipients file missing or empty: $RECIPIENTS (see docs/OPS.md)"

if [ -n "${BACKUP_DATABASE_URL:-}" ]; then
  DB_URL="$BACKUP_DATABASE_URL"
else
  DB_URL="$(security find-generic-password -a encounter -s encounter-database-url -w 2>/dev/null)" \
    || die "Keychain item encounter-database-url (account encounter) not found or not allowed"
fi
[ -n "$DB_URL" ] || die "empty database URL"

mkdir -p "$BACKUP_DIR/daily" "$BACKUP_DIR/weekly"
out="$BACKUP_DIR/daily/encounter-$TODAY.dump.age"
tmp="$out.partial"
trap 'rm -f "$tmp"' EXIT

log "dumping to $out"
# --no-owner/--no-acl so the dump restores into any throwaway Postgres.
pg_dump --format=custom --no-owner --no-acl --dbname="$DB_URL" | age -R "$RECIPIENTS" -o "$tmp"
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
