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

**What:** `scripts/backup/backup.sh` runs `pg_dump --format=custom` inside the production Postgres
container (over `railway ssh`: the database has no public address, and shouldn't) and pipes it
straight into `age`, so the plaintext dump (private notebooks, notes, Talk requests) never touches
the disk. A SHA-256 made in the container has to match what arrived. Copies land in `~/Backups/encounter/`, off Railway:

- `daily/encounter-YYYY-MM-DD.dump.age`, newest 14 kept
- `weekly/encounter-YYYY-Www.dump.age`, newest 8 kept (Sunday's dump, or the first of a new week)

A failed or near-empty dump exits non-zero and leaves the earlier copies alone.

The script reads the current database password from Railway on every run and hands it over on stdin,
so changing the password needs no change here. (The container's own copy stays old until it restarts,
which is what stopped the backup on 2026-12-31.)

### Install (once, on the Mac)

Installed on Irwin's Mac on 2026-12-19. To do it again on another Mac:

1. `brew install age railway jq`, then `railway login`, and an SSH key Railway knows
   (`railway ssh keys`).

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

3. Install the script and the launchd job (03:30 daily; if the Mac is asleep then, it runs on
   wake). The job runs its own copy of the script, so switching branches can't break it: **run this
   again after changing `backup.sh`.**

   ```sh
   mkdir -p ~/Backups/encounter
   install -m 700 scripts/backup/backup.sh ~/.config/encounter-backup/backup.sh
   sed -e "s|__HOME__|$HOME|g" -e "s|__SCRIPT__|$HOME/.config/encounter-backup/backup.sh|g" \
       scripts/backup/com.irwin.encounter-backup.plist \
       > ~/Library/LaunchAgents/com.irwin.encounter-backup.plist
   launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/com.irwin.encounter-backup.plist
   launchctl kickstart -k gui/$(id -u)/com.irwin.encounter-backup   # one run now, to test
   tail ~/Backups/encounter/backup.log
   ```

   To remove it: `launchctl bootout gui/$(id -u)/com.irwin.encounter-backup` and delete the plist.

Optional settings (environment): `BACKUP_DIR`, `AGE_RECIPIENTS_FILE`, `KEEP_DAILY`,
`KEEP_WEEKLY`, `RAILWAY_PROJECT`, `RAILWAY_ENVIRONMENT`, `RAILWAY_DB_SERVICE`.
`BACKUP_DATABASE_URL` dumps that URL with a local `pg_dump` instead, for testing.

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

## Activity record

`/facilitate/activity` (admins only) lists sign-ins, refused sign-ins, and what admins did with other people's accounts,
for a year. Read it once a month, on the day of the restore drill, and write the date in `CONTROLS.md` row 11. Look for:

- a sign-in, a role change or a reset link that nobody remembers;
- many refused sign-ins on one account;
- an admin opening pages they had no reason to.

If something is wrong: make that person a reset link (using it signs them out everywhere), or take their role away on the
desk. Rows hold account numbers only, and the app can't change them. A person's progress read through Claude is in Claude's own
log instead (`claude_calls`: who, which tool, when). If a row can't be written, people still get in, and the log says
`[activity] not written`; role changes and reset links are refused instead.

## Second sign-in step

Admins can add a code from an authenticator app to their sign-in (`src/lib/second-step.ts`). Until the code is entered, an
admin's session opens nothing a learner's wouldn't. It is asked for again after 24 hours. Nobody is made to use it until
`REQUIRE_ADMIN_SECOND_STEP` says so.

Two settings on the `web` service in Railway:

| Setting | What it does | Without it |
|---|---|---|
| `SECOND_STEP_KEY` | Encrypts the authenticator keys in the database. 32 random bytes: `openssl rand -base64 32` | The step can't be set up, and the page says so. Signing in works as before |
| `REQUIRE_ADMIN_SECOND_STEP` | `1`: an admin without the step is sent to set it up before any admin page opens | Admins are asked, not made to |

**Wrong codes.** Five in a row stop app codes for that account for 15 minutes, and every five after that again; twenty
within a day stop them for a day. Recovery codes still work meanwhile: five wrong ones from one address stop that address
for 15 minutes.

**Asked again.** This part is for everyone, from the day it is merged, with or without a key: connecting or
disconnecting Google and deleting an account ask who you are again, unless you signed in within ten minutes. So do
changing a role, making a reset link, approving Claude and changing the step itself, for admins. It asks for the code if
the step is on, otherwise the password or Google. Google doesn't have people sign in again for this: in a browser already
signed in to Google it can be one click. The second step's code is the stronger answer.

**The record comes with it.** Turning the step on or off and making new recovery codes are saved together with their row
in the activity record. If the row can't be written, they don't happen, and the page shows an error.

### Deploying it, and going back

- **Don't deploy while the nightly backup runs** (03:30 on the Mac, a few minutes). The backup holds the tables, so the
  database change would have to wait, and gives up after ten seconds.
- **Rolling back** needs the database told which changes the older version knows, or its health check fails and Railway
  won't switch to it. In the database's own shell on Railway:
  1. `SELECT max(id) FROM schema_migrations;` It should say 21. If it doesn't, stop and find out why.
  2. Have the rollback ready to press. Then run `DELETE FROM schema_migrations WHERE id > N;` and press it **at once**: a
     restart in between puts the rows back. `N` is 19 for the version before the activity record, and 20 for the one with
     the activity record alone. Never lower, or older changes would run again.
  3. `/api/health` answers 503 from that moment until the older version is up, so the uptime check may open an issue.
     Close it by hand.

  Only those rows are removed. Going forward again puts them back by running the same changes, which are safe to run
  twice, so the rule about the nightly backup holds then too.
- **After rolling back** to a version without the step: the site works, and the tables stay where they are. That version
  doesn't know about codes, so until you go forward again treat every admin account as protected by its password or Google
  alone.
- **Once forward again**, everyone who had the step on is asked for a code as before. Disconnect Claude on each admin's
  Claude page and connect it again, so that every connection is one approved with the code.

### Turning it on, in this order

1. Make the key (`openssl rand -base64 32`) and **save it in the password manager first**. Then add it to Railway as
   `SECOND_STEP_KEY` and let the service redeploy.
2. Check the way back in works: open a shell on the service (`railway ssh --service web`) and run
   `npm run second-step:reset -- your@email`. Without `--yes` it changes nothing. It should say the account doesn't have
   the step on.
3. On the site: Account settings, Second sign-in step, Start. Scan, type the code, and save the ten recovery codes
   somewhere that isn't the phone. Connect Claude again if you use it.
4. Sign out, sign in, and enter a code. Then do it once more with a recovery code.
5. Ask every other admin to do step 3. The activity record shows "Set up the second step" for each.
6. Only then, if it should be required, set `REQUIRE_ADMIN_SECOND_STEP` to `1`. To undo that, remove the setting.

### Someone lost their phone

1. **A recovery code.** On the code page: "I don't have my phone". Then "Move to a new phone" on the setup page.
2. **No codes either.** Make sure it is really them, by voice or in person. Then, in a shell on the service:

   ```sh
   npm run second-step:reset -- person@example.org          # says what it would do
   npm run second-step:reset -- person@example.org --yes    # does it
   ```

   It turns the step off for that account, signs it out everywhere and disconnects its Claude, and the activity record
   says "Second step turned off from the server". They sign in and set it up again. Only someone who can open a shell on
   the server can do this; no page can.

### The key is lost or changed

Codes from the app can't be checked. Signing in still works, and so do recovery codes; the admin pages stay closed
without one. Put the old key back if you have it. Otherwise set a new one, and each admin uses a recovery code (or the
command above) and sets the step up again.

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

## The checks on a pull request

`.github/workflows/check.yml` runs in parts, side by side, each on its own GitHub machine:

| Part | What it runs |
|---|---|
| `code` | secrets scan, types, lint, content, unit tests |
| `browser (a11y-en)`, `browser (a11y-es)` | the accessibility sweep, one language each |
| `browser (layout-forum)` | phone layout, group forums |
| `browser (groups)` | join links, leaders' tools, course groups, syllabus, films, actions, page cache |
| `browser (reader)` | the lesson reader, finishing, the first-night track, Claude, the activity record, the second sign-in step |
| `postgres` | the database tests on a real Postgres 16 |
| `app` | nothing of its own: green only when every part above is green. **This is the one the merge rule and the deploy wait for** |

- Every part runs on every pull request and on `main`. Nothing is skipped by which files changed: a filter sees the files, not what depends on them.
- A new browser check goes in the shortest `browser` part. If one part grows well past the others, split it: the slowest part is how long everyone waits.
- `check:groups` must come right after `check:join`, in the same part.
- To rerun one part: open it in GitHub and choose "Re-run failed jobs".
- The repository is public, so the extra machines cost nothing. In a private repository the same split would use more paid minutes, because each part installs and builds for itself.

## Public pages cache and a CDN in front (F205)

What the app does today, with no CDN (src/lib/public-cache.ts, src/proxy.ts):

- Every page lives under `src/app/[lang]/`; the proxy rewrites each address onto that tree.
- The public content pages (home, Hard Questions, practices, the course and study overviews and
  every session and lesson, word families, the Library, About, Privacy) are prerendered once per
  language at build time and re-rendered in the background at most once an hour. A visitor
  without the session cookie gets that copy: no database work, HTML in about 2 ms locally.
- That copy is the signed-out page for everyone: it is rendered with `dynamic = 'force-static'`,
  so cookies and headers read as empty and no reader's data can get into it.
  `npm run check:cache` proves it on a production build (byte-identical HTML for every visitor,
  equal to the build's file, no name or email in it).
- A request that carries the session cookie (`enc_session`) goes to the page's signed-in twin,
  rendered per request exactly as before, under `private, no-store`.
- Response headers on a cached page, for a visitor:
  - `Cache-Control: public, max-age=0, must-revalidate`: browsers store it but ask again every
    time (a 304 when nothing changed), so nobody sees a stored signed-out copy after signing in.
  - `CDN-Cache-Control: public, max-age=3600, stale-while-revalidate=82800`: for a CDN only
    (RFC 9213). Railway's edge does not cache, so today this has no effect.
- Everything else (/you, /account, /talk, /follow, /search, sign-in, /facilitate, /join, the
  APIs, every signed-in response, the language redirect, 404s) stays `private, no-store`.

### Step for Irwin: putting Cloudflare in front (optional, not done)

Nothing here is configured; it needs DNS and a Cloudflare account, which are Irwin's call.

1. Proxy the `encounter.understaffed.tech` DNS record through Cloudflare (orange cloud), SSL mode
   **Full (strict)**. Railway keeps its custom domain and certificate.
2. Cache Rules, in this order:
   - **Bypass cache** when any of these is true:
     - `http.cookie contains "enc_session="` (a signed-in reader: always the origin, which picks
       the signed-in twin);
     - the URI path starts with `/api/`, `/auth/`, `/you`, `/account`, `/talk`, `/follow`,
       `/facilitate`, `/join`, `/signin`, `/signup`, `/forgot`, `/reset`, `/search`;
     - the request method is not GET or HEAD;
     - the request has an `rsc`, `next-action` or `next-router-prefetch` header and you would
       rather not cache navigations at first (safe to cache later: the `_rsc` query parameter
       is part of the URL and must stay in the cache key).
   - **Bypass cache** for a bare (unprefixed) public address when the reader would be sent to
     their own edition: `http.cookie contains "enc_lang=es"` or `"enc_lang=pt"`, or
     Accept-Language starts with `es` or `pt` (`any(starts_with(http.request.accept_language[*],
     "es"))`, the same for `pt`). The origin then answers with its private 307 to /es or /pt.
     Addresses under `/es/` and `/pt/` never redirect and can always be cached.
   - **Eligible for cache** for everything else, Edge TTL "Use cache-control header if present"
     (Cloudflare reads `CDN-Cache-Control` first), Browser TTL "Respect existing headers".
     Keep the query string in the cache key.
3. On each deploy, **Purge Everything** (or purge by prefix) after Railway reports the new build
   healthy; otherwise readers can see the old copy for up to an hour (a day at most, stale).
   A deploy id mismatch already makes an old tab reload onto the new build.
4. Check from a terminal: `curl -sI https://encounter.understaffed.tech/questions/hell` twice
   should show `cf-cache-status: HIT` the second time; with `-H 'Cookie: enc_session=x'` it must
   show `DYNAMIC` or `BYPASS` and `private, no-store`.

What it buys: the cached pages come from the nearest Cloudflare city (Mexico City, São Paulo)
instead of Railway's region, and a burst of visitors from a shared post never reaches Node or
the database. Signed-in readers are unchanged.
