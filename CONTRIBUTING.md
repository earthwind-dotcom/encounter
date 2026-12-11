# Working on Encounter

For anyone joining, and for their coding agents. Read this, then `docs/ROADMAP.md` and
`docs/EDITORIAL.md`.

## Setup

```
git clone https://github.com/earthwind-dotcom/encounter.git
cd encounter
npm install
npm run dev     # http://localhost:3000
```

No database to install: locally the app uses PGlite, an embedded Postgres, stored in `.data/`
(ignored by git). Delete `.data/` to start fresh. The first account you create locally is admin.

## How we work

- **Branch, then pull request.** Don't push to `main` directly; `main` deploys to production on
  Railway automatically. Name branches `yourname/short-topic`.
- **Keep PRs small** and say what changed and why.
- **Before pushing:** `npm run check:content && npm test && npm run lint && npm run typecheck && npm run build`.
  CI runs the same.
- **Editing or translating content?** `npm run check:content` alone is enough while you work (under a
  second, no database): it checks every file's frontmatter, that a translation keeps its English
  twin's ids, notebook fields and steps, that links and bibliography ids resolve, and the em dash and
  label rules. `npm run check:content -- content/questions/hell.es.md` reports on one file. Each
  problem names the file, the line and the field.
- **Dates on content.** Every content file carries `published:` and `updated:` (YYYY-MM-DD) in its
  frontmatter; `npm run check:content` fails without them. A new file gets today's date in both.
  Bump `updated` when you change what a page means (a claim, a label, a step, a source), not for a
  typo, a comma or a link fix. Readers see it ("Updated Dec 10, 2026" in the byline, both dates at
  the foot), and so do search engines (`dateModified` in the JSON-LD, `lastModified` in the
  sitemap). A translation's dates are its own: bump the Spanish file's `updated` when you change the
  Spanish. The dates live in the files because Railway builds have no git history; they were
  backfilled once from git with `scripts/backfill-content-dates.mts`.
- **Content changes are PRs too.** A second person reads every new Hard Question or session
  before it's marked reviewed.
- **The content desk.** Admins see every content item at `/facilitate/content`: Spanish and
  Portuguese present, behind or missing, the review ledger, word counts and open suggestions from
  readers ("Suggest an edit" on each page, reviewed at `/facilitate/suggestions`). Filter it to
  what needs you. The PR template carries the content checklist; the issue templates
  "Content correction" and "Translation review" are for people who work in GitHub.
- **Two people, two agents.** If you and someone else are both working, pull `main` before you
  start, work on your own branch, and rebase before opening the PR. Avoid both editing the same
  content file at once; say in the PR description which files you're taking.

## Where things are

```
content/            everything published (Markdown + JSON)
  questions/        Hard Questions; <slug>.es.md for Spanish
  course/           the 13 sessions; participant and facilitator parts
  study/            Reading the Bible Well: 36 lessons, notebook fields in frontmatter
  library/          the imported Marginalia articles, one HTML file each (<section>/<slug>.html)
src/app/            routes (Next.js 16 App Router)
src/lib/            db, auth, content loading, i18n
src/components/     UI
scripts/            importers (legacy site, vault)
tests/              vitest
legacy/             the original Marginalia site and its tooling, frozen
docs/               roadmap and editorial rules
```

## Next.js 16

This is Next.js 16, which differs from older versions: `params` and `cookies()` are async,
`middleware` is now `proxy`, Turbopack is the default. The bundled docs are in
`node_modules/next/dist/docs/`. Check them before writing framework code.

## Adding a Hard Question

1. Copy an existing file in `content/questions/`. Keep the frontmatter keys, and set `published:`
   and `updated:` to today.
2. Follow `docs/EDITORIAL.md`: plain voice, no em dashes, five labels only, real sources only,
   end with `## Where this leaves you`.
3. `npm test` checks labels, em dashes, the open-door ending, and that every link resolves.
4. Leave the `reviews:` ledger empty. A named reviewer adds their own entry (see `docs/EDITORIAL.md`,
   "The review ledger").

## Translations

Spanish lives beside the English: `content/questions/<slug>.es.md`, `content/course/session-NN.es.md`,
`content/course/gospel-plainly.es.md`, `content/about/<slug>.es.md`. Keep the confidence labels in
English inside the brackets (`*[consensus: ...]*`, `*[my read]*`) so they render as translated
badges, and don't let a label wrap across a line break. Change an English file, change its Spanish
file in the same PR; `npm test` fails if a Spanish session loses a label or changes status.
Each translation records the English it was translated from in `source_hash:`. When you bring a
translation up to date with its English, stamp it: `npm run i18n:stamp -- content/questions/hell.es.md`
(a new translation too). If an English page changes and its translation doesn't, `npm run check:content`
lists the translation as behind its English (a warning, not a failure) and readers of that translation
see a quiet note linking to the English. Only stamp a file you've checked against its English.
Interface strings are in `src/lib/i18n.ts` or a `COPY` object at the top of the page.
Interface strings always have all three languages: type them `UiText` / `UiCopy` from
`src/lib/i18n.ts` (`const C = {...} satisfies UiCopy`), and `tests/ui-copy.test.ts` fails on any
`{ en, es }` literal in `src/` that is missing `pt` (or `es`). Only content read from `content/`
uses the partial `Localized` type.

Language lives in the address on public pages: English is bare (`/questions/x`), Spanish and
Portuguese are `/es/...` and `/pt/...` (`src/lib/lang-url.ts`, rewritten in `src/proxy.ts`).
Wrap every internal link in `lhref(lang, href)` (or `useLhref()` in a client component without a
`lang` prop); it leaves private pages (/you, /account, /talk, /facilitate, /follow) unprefixed. A new
public page goes in `isLocalizable()`; a content page passes `editions: editionsOf(...)` to `seo()`
so hreflang lists only real translations.

## Adding a database change

Append a migration to `src/lib/migrations.ts`. Never edit one that has shipped. Make every
statement safe to run twice (`IF NOT EXISTS`). Add a test in `tests/`.

- **Several related writes?** Put them in one transaction: `await db.tx(async (t) => { ... })`,
  and use `t`, not `db`, for every statement inside (it works on PGlite and on Postgres).
- **Real Postgres.** Tests use PGlite unless `TEST_DATABASE_URL` is set; then every `createTestDb()`
  is a fresh schema on that server, through the production driver. CI's `postgres` job runs all
  database tests on Postgres 16 that way, including every migration run twice
  (`tests/db-engine.test.ts`). Locally: `docker run -d -p 127.0.0.1:5541:5432 -e POSTGRES_PASSWORD=pg postgres:16`, then
  `TEST_DATABASE_URL=postgres://postgres:pg@127.0.0.1:5541/postgres npm test -- tests/db-engine.test.ts`.

## Adding a server action or a page

Add its row to `src/lib/authz-matrix.ts` (who may use it: visitor, learner, facilitator, group
leader, admin) and a scenario in `tests/authz-matrix.test.ts`. The test signs in as every role,
calls every action and opens every protected route, and fails on an action or page without a row.
