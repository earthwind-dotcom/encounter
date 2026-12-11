# Editorial rules

Everything Encounter publishes follows these. `npm test` checks the ones a machine can, and
`npm run check:content` checks a content file's fields, translations and links in under a second.

## Voice

Written for someone with no church background, alone, on their phone, at a low moment.

- **Plain.** No word a 12-year-old outside church would need explained. Translate church words:
  sin, saved, grace, gospel, repent, Scripture, testimony, fellowship. If you use one, say what it
  means in the same breath.
- **Second person, warm.** Talk to the one person reading.
- **Contractions.** "You don't", not "you do not" (the imported Library keeps its own register).
- **No em dashes.** Anywhere. Use a comma, a colon, or a new sentence. *(checked)*
- **Honest about the hard parts,** before anyone else has to point them out.
- **Never assume the reader is "in".** No "we believers", no "our faith".
- **End on an open door.** Every Hard Question ends with `## Where this leaves you`: the real
  thing on offer, one small next step, and genuine freedom. *(checked)*

Also avoid: culture-war framing, decline statistics, altar-call rhythm, fear as motivation.

## Confidence labels

Five, and only five. Never invent a sixth. *(checked)*

| Label | Means |
|---|---|
| **Consensus** | Nearly all specialists, believing or not, agree |
| **Strong majority** | Most agree; a real minority dissents |
| **Debated** | The field is genuinely split |
| **Our read** | Our judgment, offered as ours |
| **Rejected** | A popular claim the evidence doesn't support |

In Markdown, write `[consensus]`, `[debated: the two views]`, or `[our read]`. The vault's
`[my read]` renders as "Our read". In question frontmatter, use the `standing:` list.

Label claims **inline, at the claim**, in Hard Question answers too, not only in the `standing:`
list: an inference must never read as settled as a consensus fact. `npm test` checks a heuristic
for every question with `theme: history` or `theme: the-bible`: at least three inline labels
before "Where this leaves you", and a label in every paragraph or list item that leans on
scholars, historians, specialists, archaeology or manuscripts, or dates something with a number
("around 116", "in the 50s"). A one-line lead-in ending in a colon is exempt. Translations must
carry the same number of labels as the English. *(checked)*

## Sources

- **Never invent a citation.** If it can't be verified against publisher, library or journal
  records, drop it rather than soften it.
- Give author, title, publisher and year. Prefer books a curious reader can actually get.
- Present the strongest skeptical voice fairly (Ehrman is on several reading lists on purpose).
- **One bibliography.** Every work the site cites is in `content/bibliography.json`, once, under a
  stable key (`ehrman-2012-did-jesus-exist`). Hard Question `reading:` and practice / word family
  `sources:` lists cite by key, with a note in the page's language:
  `- { ref: dunn-1998-paul, note: "on flesh and Spirit in Paul." }`. The citation line is built
  from the entry, so fix a book's details there, once. The prose lists (course "Sources.", lesson
  "To go further", Library apparatus) still carry their own text; any title they italicize must be
  registered. A new work goes into the bibliography only when a page cites it, with only the
  details you have checked (leave a field out rather than guess, and say why in `notes`). `npm test`
  fails on an unknown key, a duplicate entry, an unregistered title, or an entry no page cites.
- Where something is widely repeated but unchecked, say so on the page instead of printing it.

## Content status

Sessions carry `status:` in frontmatter: `outline` → `draft` → `reviewed` → `published`. The app
tells readers when a session is an outline or a draft.

**The review ledger.** Who has checked a page is recorded in its frontmatter and shown to readers
under the sources (Hard Questions, sessions, lessons, practices, word families):

```yaml
reviews:
  - { who: jdoe, role: sources, date: 2027-01-15, scope: "Every citation and date" }
```

`who` must be a person in `content/reviewers.json` (the public register at /about/reviewers) and
`role` one of the register's roles that person holds: `scholar`, `sources`, `pastoral`, `language`.
A page with no entry says "Not yet reviewed by a scholar". Only a named person's review goes in the
ledger: tests and AI critique (such as the 2026-12-09 critic panel) are not reviews. The old
`reviewed: true` flag is retired. **Nobody is named yet, so no page is reviewed** (true on
2026-12-11). The content desk at `/facilitate/content` (admins) shows the current state of every
page, so this line doesn't have to.
Naming a reviewer, and whether names are public, is Irwin's call.

## Pastoral guardrails

- The goal is stated, never disguised. No bait-and-switch.
- A clear invitation, never coercion: no fear tactics, no manufactured urgency, no love-bombing.
- Never share a person's story without explicit permission and their approval of the wording.
- Anything about abuse, self-harm or crisis points to real help first (the Talk page does).
- Topics that need pastoral sign-off before publishing: sexuality and gender, abuse, suicide,
  specific churches or leaders.

## Languages

English, Spanish, Portuguese. Brand and section names (Encounter, Reflections, Roots,
Provenance) stay in English. Translate a Hard Question by adding `content/questions/<slug>.es.md`
(or `.pt.md`) with the same frontmatter keys. Untranslated pages show an honest notice. A translation whose English changed after it was stamped (`source_hash:`, see CONTRIBUTING) shows a quiet "the English was updated" note. Portuguese
has not been reviewed by a native speaker.
