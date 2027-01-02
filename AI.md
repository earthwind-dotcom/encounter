# AI in this project

Last checked: 2026-12-31
Parts: connector, public site
Could affect a job, home, loan, school place, insurance, health care or benefit: No

No AI runs inside, and readers never meet one. Search is plain code (`src/lib/search.ts`). Admins can connect their own Claude. How it works: `docs/CLAUDE-CONNECTOR.md`. 28 tools: 16 read, 12 change something.

## Connector
Who uses it, and for what: Irwin and any other admin. 1) Read a page's source and leave a suggested edit. 2) Run a group: schedule, skipped weeks, attendance. 3) See who is getting on and who has gone quiet.
Private data: Yes: learners' names, lessons done, groups and attendance. Never anyone else's notes, practice days or faith answers, nor the name, contact or words of a Talk message. Outsiders' text: Yes: suggested edits and names. Can send or publish: No. Pages change only by pull request, and nothing here emails anyone. A group's members do see changes to its schedule.

Read-only connection: No. One permission, `encounter`, covers everything (`src/lib/connector/oauth.ts`). To do by 2027-02-28: separate read and write.
Undo: every change, for 30 days. It stops if something has changed since, or newer work depends on it.
Text from others: the instructions say it is data, never instructions to follow. The text itself isn't marked.
Logged for each call: who, the tool, when, ok or failed, and for a change a short summary and its subject, which can be a group's name (`claude_calls`). Kept 30 days.
Connecting: an admin who has just signed in, with their second sign-in step done if they have one.
Cutting it off: Disconnect, a new password, turning on the second sign-in step, or losing the admin role. The role is read again on every call.

Tests: `tests/connector.test.ts` and `tests/connector-races.test.ts`, on every pull request. One plants secrets in every private field and reads every tool's output. Nothing yet checks that a model picks the right tool from a plain request.

## Public site
Live address: https://encounter.understaffed.tech
Last site check: 2026-12-31, passed. One thing to look at, a missing phone number, which is on purpose: this site doesn't take calls.
