# The Claude connector

An admin can connect their own Claude (claude.ai, web or phone) to Encounter and run it from a chat: read any page's
source, see how people are getting on, run groups, work through suggested edits, and keep their own notes. Everything
Claude changes is listed on **/facilitate/claude** for 30 days with an Undo button.

## Connecting

On the desk, open **Claude** and follow the three steps: add a custom connector in Claude, paste
`https://<the site>/api/mcp`, choose Connect, sign in (password or Google), approve.

Disconnect on the same page. A password reset, turning on the second sign-in step, or losing the admin role also
disconnects it. Approving is asked only of someone who signed in (or confirmed it's them) in the last ten minutes, with
their second step done if they have one. Where the server requires the step (`REQUIRE_ADMIN_SECOND_STEP=1`), a
connection works only while its admin has it on.

## Who and what

- **Admins only.** The role is read again when connecting, when a token renews, and on every call. A learner or
  facilitator who follows the link gets a kind "this is for admins" page and no code is made.
- **It shows no more than the admin pages do.** Completion, groups, attendance, suggested edits. Never anyone else's
  notes, notebook, practice days or stage answer, and never the name, contact or words of a Talk message (only topic,
  language, status and dates, and the topic only if it is one of the form’s own, `src/lib/talk-topics.ts`. “I think I want to follow Jesus” comes back as
  “other”, and so does the form’s default, so that “other” doesn’t give it away). `tests/connector.test.ts` plants secrets in each of those and reads every tool's output.
- **Pages are read only.** They live in `content/`, so they change by pull request. Claude can leave a suggested edit,
  which waits on /facilitate/suggestions. Nothing here can publish.
- **The editorial rules go with it.** `INSTRUCTIONS` in `src/lib/connector/server.ts` is a short form of
  [EDITORIAL.md](EDITORIAL.md), and `house-rules.ts` refuses a suggested edit with an em dash, a sixth confidence
  label, or a bibliography key that doesn't exist. Change EDITORIAL.md, change these.
- **Left out on purpose:** roles, passwords, join codes, co-leaders, group membership, deleting accounts, sending mail.

## How it works

| Piece | Where |
|---|---|
| Sign-in for apps (OAuth 2.1, PKCE, rotating tokens, hashes only) | `src/lib/connector/oauth.ts`, `src/app/api/oauth/*`, `src/app/oauth/start`, `src/app/.well-known/*` |
| Consent page | `src/app/[lang]/oauth/authorize` |
| The endpoint (stateless, token only, ignores the session cookie) | `src/app/api/mcp/route.ts` |
| Tools | `src/lib/connector/tools/{read,write}.ts` |
| Undo | `src/lib/connector/undo.ts`, triggers in migration 17 |
| Tests | `tests/connector.test.ts`, `tests/connector-races.test.ts` (things happening at once: run it on real Postgres), `npm run check:claude` (a real browser) |

A request to connect waits in a 15-minute cookie while the person signs in, so it survives the trip to Google.

**A writing tool runs in one transaction** tagged with the call's number; one person's calls run in turn. Triggers on
the tables tools may write to keep each row as it was. Undo puts them back, unless something has changed since or
something newer depends on them: then it stops and touches nothing.

**Locks:** lock a group or notebook with `FOR NO KEY UPDATE`, never `FOR UPDATE`. The app's own saves check that the
group exists, and a full lock makes the two deadlock. Hold a group's members (`holdMembers`) before writing a register.

**Names:** a number is only ever an id. For a change, a name must be the whole name, or a first or last name only one
has; otherwise the tool refuses and lists who it could be.

**30 days:** older changes are not listed and can't be undone. The rows are deleted by a clean-up that runs daily in the
server (`src/lib/housekeeping.ts`), a minute after it starts, and at most once an hour on a sign-in or a call from Claude.

**Adding a tool that writes to another table?** Add the trigger for that table in a new migration, and the table to
`WATCHED` in the test. Call the app's own function with `call.db`, never `getDb()`: the outer connection would wait on
the transaction for ever.

**JSON columns:** write `$1::text::jsonb`, not `$1::jsonb`. With the plain form the Postgres driver encodes the string a second
time, and PGlite hides it.

No environment variables. `SITE_URL` (already set) is the address Claude is given.
