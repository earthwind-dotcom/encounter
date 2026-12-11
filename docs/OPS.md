# Operations: backups, restore drill, alerts, uptime

What keeps production safe and who hears about it when it isn't. No new vendor accounts: backups
run on Irwin's Mac, alerts go out through the app's own email, and the uptime check is a GitHub
Actions workflow in this (public) repo.

| What | Where | How often | Who hears |
| --- | --- | --- | --- |
| Encrypted database backup | Mac, launchd `com.irwin.encounter-backup` | daily 03:30 | `~/Backups/encounter/backup.log` |
| Restore drill | Mac, by hand | monthly (first Monday) | the terminal |
| Server error alerts | app, `src/instrumentation.ts` | every error, 1 email per digest per hour | `ALERT_EMAILS` (fallback `ADMIN_EMAILS`) |
| Uptime check | `.github/workflows/uptime.yml` | every 15 minutes | an issue labelled `uptime` (GitHub emails watchers) |

## Health endpoint

`GET https://encounter.understaffed.tech/api/health` (live). Returns no secrets:

```json
{ "ok": true, "db": "postgres", "migrations": { "latest": 9, "expected": 9 }, "email": true }
```

- `ok`: the database answered and every migration this build knows about is applied. HTTP 200
  when true, 503 when false.
- `db`: `"postgres"` in production. `"pglite"` means `DATABASE_URL` is missing and the app is on
  the embedded database: treat that as an outage (data would not persist).
- `migrations.latest` / `migrations.expected`: the newest applied migration and the newest one
  in the code. A mismatch means a migration failed on boot.
- `email`: an email provider is configured. `false` means password resets, Talk replies and
  error alerts are not being sent.

## Backups

**What:** `scripts/backup/backup.sh` runs `pg_dump --format=custom` against production and pipes
it straight into `age`, so the plaintext dump (private notebooks, notes, Talk requests) never
touches the disk. Copies land in `~/Backups/encounter/`, off Railway:

- `daily/encounter-YYYY-MM-DD.dump.age`, newest 14 kept
- `weekly/encounter-YYYY-Www.dump.age`, newest 8 kept (Sunday's dump, or the first of a new week)

A failed or near-empty dump exits non-zero and leaves the earlier copies alone.

### Install (once, on the Mac)

Nothing below has been done yet. Run it in order.

1. Tools. `libpq` gives `pg_dump`, `pg_restore` and `psql` (keg-only; the scripts add its path
   themselves). `pg_dump` must be at least the server's major version; Homebrew's current libpq
   is newer than Railway's Postgres, which is fine.

   ```sh
   brew install age libpq
   ```

2. An age key pair just for these backups. The public half (recipient) encrypts; the private
   half (identity) is needed only to restore.

   ```sh
   mkdir -p ~/.config/encounter-backup && chmod 700 ~/.config/encounter-backup
   age-keygen -o ~/.config/encounter-backup/identity.txt
   age-keygen -y ~/.config/encounter-backup/identity.txt > ~/.config/encounter-backup/recipients.txt
   chmod 600 ~/.config/encounter-backup/identity.txt
   ```

   **Put a copy of `identity.txt` somewhere that is not this Mac** (1Password, or printed and
   filed). Without it the backups cannot be opened; with it, anyone holding a backup can read it.

3. The production database URL in the Keychain. In Railway, open the Postgres service,
   Variables, and copy `DATABASE_PUBLIC_URL` (the public one: the Mac is outside Railway's
   private network). Then:

   ```sh
   security add-generic-password -a encounter -s encounter-database-url -w 'postgresql://...'
   ```

4. Run it once by hand. macOS may ask whether `security` may read the item: choose **Always
   Allow**, so the 03:30 run is not blocked by the prompt.

   ```sh
   mkdir -p ~/Backups/encounter
   bash ~/Projects/encounter/scripts/backup/backup.sh
   ls -l ~/Backups/encounter/daily ~/Backups/encounter/weekly
   ```

5. Install the launchd job (03:30 daily; if the Mac is asleep then, it runs on wake):

   ```sh
   sed -e "s|__HOME__|$HOME|g" \
       -e "s|__SCRIPT__|$HOME/Projects/encounter/scripts/backup/backup.sh|g" \
       ~/Projects/encounter/scripts/backup/com.irwin.encounter-backup.plist \
       > ~/Library/LaunchAgents/com.irwin.encounter-backup.plist
   launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.irwin.encounter-backup.plist
   launchctl kickstart -k gui/$(id -u)/com.irwin.encounter-backup   # one run now, to test
   tail ~/Backups/encounter/backup.log
   ```

   The job runs the script from the main checkout, so keep `~/Projects/encounter` on `main`
   (or point `__SCRIPT__` at a copy outside the repo).

   To remove it: `launchctl bootout gui/$(id -u)/com.irwin.encounter-backup` and delete the plist.

Optional settings (environment): `BACKUP_DIR`, `AGE_RECIPIENTS_FILE`, `KEEP_DAILY`,
`KEEP_WEEKLY`. `BACKUP_DATABASE_URL` overrides the Keychain and exists only for testing.

**Optional off-site copy:** the files are encrypted, so `~/Backups/encounter` can also be synced
to iCloud Drive or an external disk. A Mac-only copy does not survive losing the Mac.

### Check it is running

```sh
launchctl print gui/$(id -u)/com.irwin.encounter-backup | grep -E 'state|last exit'
tail -5 ~/Backups/encounter/backup.log
ls -lt ~/Backups/encounter/daily | head -3
```

## Restore drill

`scripts/backup/restore-drill.sh` decrypts the newest backup (daily or weekly), restores it into
a throwaway Postgres in Docker (`postgres:18`, removed afterwards), and prints the row count of
every table. It then checks the tables people can't recreate (`users`, `notes`,
`notebook_entries`, `conversation_requests`) against the last passing drill, saved in
`~/Backups/encounter/drill-counts.tsv`.

```sh
open -a Docker      # Docker Desktop must be running
bash ~/Projects/encounter/scripts/backup/restore-drill.sh
```

Exit 0 is a pass (and the counts are saved). Exit 2 means it restored but a key table has fewer
rows than last time: check whether that is real (people do delete notes and accounts). If it is
expected, delete `drill-counts.tsv` and run it again. Exit 1 is an error (missing key, no
backup, restore failed).

Without Docker, point it at an **empty** scratch database on a Postgres you already run:
`RESTORE_DATABASE_URL=postgres://localhost/encounter_drill bash .../restore-drill.sh`. Other
settings: `BACKUP_FILE` (a specific `.dump.age`), `AGE_IDENTITY_FILE`, `PG_IMAGE`.

Do it monthly. It is the only proof the backups work.

### Restoring production for real

Only after deciding the live database is lost or damaged. Restore into a **new** Railway
Postgres, never over the old one, so nothing is lost twice.

1. In Railway, add a new Postgres service and copy its `DATABASE_PUBLIC_URL`.
2. Decrypt and restore:

   ```sh
   age -d -i ~/.config/encounter-backup/identity.txt -o /tmp/encounter.dump \
     ~/Backups/encounter/daily/encounter-YYYY-MM-DD.dump.age
   pg_restore --no-owner --no-acl --exit-on-error --dbname='<new DATABASE_PUBLIC_URL>' /tmp/encounter.dump
   rm /tmp/encounter.dump
   ```

3. Point the `web` service's `DATABASE_URL` at the new database (a reference variable to the new
   service), redeploy, and check `/api/health` shows `ok: true` and the expected migrations.
4. Update the Keychain item to the new URL:
   `security add-generic-password -U -a encounter -s encounter-database-url -w '<new URL>'`.

## Error alerts

`src/instrumentation.ts` exports Next's `onRequestError`, which runs for every error the server
captures (pages, route handlers, server actions, proxy). For each one `src/lib/error-alerts.ts`:

- logs one line to Railway: `[encounter:error] {"tag":"encounter:error","digest":...,"path":...,"routeType":...}`
- emails `ALERT_EMAILS` (comma-separated; falls back to `ADMIN_EMAILS`) through the app's
  existing `sendEmail`, **at most once per digest per hour**. The memory of what was sent lives
  in the server process, so a redeploy resets it.

The email holds the error's first line, its digest, the method, the path without its query
string (reset links carry tokens there) and the route. Never headers, cookies or request bodies.
The digest is the same one shown to the person on the error page: search Railway's logs for it
to find the full stack trace.

To set who gets alerts, add `ALERT_EMAILS` to the `web` service variables in Railway. If
`/api/health` shows `email: false`, no alerts are being sent.

## Uptime

`.github/workflows/uptime.yml` runs every 15 minutes (and on demand from the Actions tab: **Run
workflow**). It fetches `/api/health` up to three times, 20 seconds apart, and passes only on
HTTP 200 with `ok: true` and `db: "postgres"`.

On failure it opens an issue labelled `uptime` (creating the label if needed), or comments on the
one already open, with the status and the first 300 characters of the response. GitHub emails
the issue to anyone watching the repo: make sure Irwin watches `earthwind-dotcom/encounter`
(Watch, All activity, or Custom with Issues) and has email notifications on.

It never closes anything. When the site is back, close the issue by hand with a line on what
happened.

Notes:

- GitHub runs scheduled workflows late when it is busy (often 5 to 15 minutes), so this catches
  outages, not blips.
- GitHub turns off scheduled workflows in a public repo after 60 days with no commits. If the
  repo goes quiet, re-enable it under Actions, uptime.
- The repo is public, so these runs cost no Actions minutes.
