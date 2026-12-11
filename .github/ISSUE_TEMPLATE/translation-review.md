---
name: Translation review
about: Ask for, or report on, a check of a Spanish or Portuguese page against its English.
title: "Translation review: <file>"
labels: translation
---

<!--
The content desk (/facilitate/content, admins) lists every translation that is missing, behind its English, or never stamped.
-->

**File:** <!-- e.g. content/questions/hell.es.md -->

**Language:** Spanish / Portuguese

**Why now:** missing / behind its English / never stamped / a reader flagged it

**Reviewer:** <!-- name; a native speaker for Portuguese -->

## What the reviewer checks

- [ ] It says what the English says, in plain words a reader outside church would follow.
- [ ] Confidence labels stay in English inside the brackets (`*[consensus: ...]*`) so they render as translated badges.
- [ ] Ids, numbers, notebook fields and steps match the English (`npm run check:content -- <file>`).
- [ ] Book names and quotations use the translation's own Bible conventions.
- [ ] No em dashes.

## Findings

<!-- Line by line, or "reads well, no changes". -->

## When it's fixed

Stamp it in the same PR: `npm run i18n:stamp -- <file>`. Add a review ledger entry only if the reviewer is named in `content/reviewers.json` with the `language` role.
