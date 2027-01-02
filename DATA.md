# Data in this project

Level: 3
Last checked: 2026-12-31
Owner of the data: Understaffed (Irwin Ortega), for the people who use Encounter
Accounts owned by: Understaffed. This is our own app, not a client's.

Why level 3: people write private notes about their faith and can send messages asking to talk. Some of that is close to pastoral notes, so we take the higher level. The public wording is the privacy page (`src/app/[lang]/privacy/page.tsx`). When one changes, change the other.

## What it holds about people
| Field or record | Why we need it | Who can see it | Deleted when |
|---|---|---|---|
| Name, email, scrambled password, language, joined and last signed in | Sign-in | The person, admins. Name only: leaders of a group they join, and its forum | They delete the account |
| Google account ID, for people who use Google sign-in | Sign-in | Nobody in the app | They disconnect it or delete the account |
| Sign-in sessions: scrambled key, browser name | Keep someone signed in | Nobody in the app | 60 days after signing in, or at sign-out |
| Second sign-in step, admins only: the authenticator app's key, encrypted with a key that lives with the host and not in the database; ten recovery codes, scrambled; a count of wrong codes, cleared within three days | Keep admin pages closed to someone with a stolen password | Nobody. The person sees the key once while setting up, and the codes once | They turn it off, stop being an admin or delete the account; an unfinished setup, after a day or two |
| Password reset records | Reset links | Nobody | 7 days |
| Notes and study notebook (stored as plain text) | Their own study | The person. The database owner could technically read them and doesn't | They delete them or the account |
| Lessons done, last page opened, practice days | Show where they are | The person; group leaders and admins see lessons done; admins see last activity, never which page | They delete the account |
| Where they are with following Jesus (optional) | For them, and follow-up if they want it | The person, admins; never groups | They change it, pick "I'd rather not say", or delete the account |
| Group membership and attendance | Run a group | Leaders, admins | They leave the group or delete the account |
| Group forum posts | Group talk | The group, its leaders, admins | They delete the post or the account |
| Forum reports | Safety | Admins | The account or the group is deleted |
| Talk messages: name, contact, what they wrote | So Irwin can reply | Irwin only | When they ask |
| Suggested edits | Fix the content | Admins | They delete the account |
| Activity record: sign-ins, refused sign-ins, password resets, Google connected or disconnected, account deletions, role changes, an account that starts as an admin, reset links an admin made, an admin opening a person's page, the Talk messages or the record itself, and an admin's second sign-in step being passed, refused or changed. Account numbers, what and when only (`src/lib/activity.ts`) | Spot someone getting in who shouldn't; admins answer for what they open | Admins | A year. The app can't change a row or delete it sooner: the database refuses. Reading someone's progress through Claude is in Claude's log instead (`claude_calls`: who, which tool, when; 30 days). A deleted account leaves its bare number until then, so deleting an account can't wipe the trace of what was done to it |
| Daily page counts | See what is used | Admins | Nothing in them about a person |

## Vendors that touch it
| Vendor | What it gets | Where | Agreement |
|---|---|---|---|
| Railway | The app and its database | Not confirmed | Standard terms |
| Google | Google sign-in; the emails the app sends | Not confirmed | Workspace terms |
| Cloudflare | Lesson videos: a viewer's address and which video | Global | Standard terms |
| Anthropic | What an admin looks up through the Claude connector. Never other people's notes or notebooks, any forum post, or a message's words, name or contact. An admin's own notes, notebook and practice days can go if they ask for them | Not confirmed | Standard terms |
| Nightly backups | An encrypted copy of the database, kept about two months | Off Railway, on a computer we own | Ours |

## AI
- Used to write the code: Claude Code, on made-up data.
- Inside the product: none for readers. Admins can connect Claude (`docs/CLAUDE-CONNECTOR.md`).

## Test data
- Tests make their own people in a throwaway database. No data file about a real person is kept in this repo.

## Rules that apply
- FTC Act (we do what the privacy page says) and Montana's breach notice law.

## Keys
- `SECOND_STEP_KEY`, in the host's settings only, opens the authenticator keys above. Keep a copy in the password manager. What happens if it's lost: `docs/OPS.md`, "Second sign-in step".

## Open items
- `CONTROLS.md` lists what isn't met yet, with dates.
- Talk messages have no delete date. Recommended: a year after they're answered.
- Notes and notebooks aren't encrypted inside the database. The privacy page says so.
- Confirm the hosting region and which agreement covers each vendor.
