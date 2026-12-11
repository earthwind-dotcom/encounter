## What changed

<!-- One or two sentences. Link the finding or issue if there is one (F123, #45). -->

## Content checklist

Skip this section if the PR touches no file under `content/`.

- [ ] **English and Spanish in this PR.** Every changed `.md` has its `.es.md` twin changed here too.
- [ ] **Portuguese where it exists.** If a `.pt.md` file sits beside the English, it's updated here, or the PR says why not.
- [ ] **Translations stamped.** Each translation I checked against its English is stamped (`npm run i18n:stamp -- <file>`).
- [ ] **Only the five confidence labels:** consensus, strong majority, debated, our read, rejected. No sixth.
- [ ] **Sources verified.** Every new citation is a real, published work in `content/bibliography.json`, checked against the publisher, a library or the journal. Nothing invented; anything I couldn't verify is dropped and named below.
- [ ] **Dates.** A new file has `published:` and `updated:` (today). I bumped `updated` on each file whose meaning changed, not for a typo or a link fix (a translation's `updated` is its own).
- [ ] **No em dashes** anywhere.
- [ ] **Pastoral topic?** Sexuality and gender, abuse, suicide, or specific churches or leaders: this PR needs a pastor's sign-off before it merges (say who below).
- [ ] `npm run check:content` and `npm test` pass.

Sources I couldn't verify, and who needs to look:

## Code checklist

- [ ] New pages, routes or server actions have a row in `src/lib/authz-matrix.ts`.
- [ ] Interface copy is `Record<Lang, string>` with English, Spanish and Portuguese.
- [ ] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` pass.
- [ ] UI changes checked at 390 and 1280, light and dark.
