# Handoff: the full look (branch `concept/full-look`)

Three sample screens, not merged and not live: the member home, the course cover and a session. Updated 2027-01-01.
This repo is public, so the owner's notes, the picture page and the plan are in the private vault note "App Remodel", step 4b.

## What's done
- **Home:** the thirteen sessions are one strand of glass and the sun is a bead you hold. Dragging it changes the light, the big readout, the card and the steps. Tap a bead, or use the arrow keys, Home and End. Letting go drops light into the card.
- **Course cover:** the four title sentences with each part's sessions as joined drops. Further down, each part is a strand over its own place.
- **Session:** the question in glass, the steps as a strand on wide screens, then plain paper for reading. No words changed.
- **Light theme** is a clear morning with dark ink. **Dark theme** is the hour before dawn.
- **A bug fixed on the way** (commit f337aa0, `src/lib/db.ts`, with a test): pages and API routes could each open their own local PGlite on one folder and miss each other's writes. Local and test only; production is Postgres. It can go to `main` on its own.

## Where things are
| File | What it does |
|---|---|
| `src/components/land/liquid.ts` | the glass (WebGL2): joined shapes, bending light, frost |
| `src/components/land/hand.ts` | the sun you hold |
| `src/components/land/morning.tsx` | the home's first screen |
| `src/components/land/land.tsx` | the landscape, its light, and every pool of glass |
| `src/components/land/parts.tsx`, `scenes.ts` | the pieces and the photos |
| `src/app/land.css` | all styles for these pages |

Without WebGL2 the same pieces fall back to plain frosted CSS.

## See it
The helper scripts are in `.data/`, which git ignores, so they're only in the worktree `.encounter-look` on the MacBook Air. Run from that folder:
```
.data/show.sh          # last build, new made-up database and member; :4744 and, for the home Wi-Fi, :4750
.data/stop.sh 4750; .data/stop.sh 4744
```
Changed the code? `.data/stop.sh 4744 && lockf -k ~/.claude/state/heavy.lock memcap 8 npm run build && .data/show.sh`

## Checked on the final screens
Types, lint and build. Browser check: lesson reader. Accessibility: the full sweep in English and Spanish had one finding (the course title), fixed; the three sample pages were run again and are clean. Contrast of every line over photo or glass on the home, both themes, phone and laptop, with the sun at its last stop.

## Checked just before the last style changes (bars, and the shade under the greeting)
Home and course path browser checks. Dragging, tapping, keys and opening a session, on phone and laptop sizes. Safari's engine: glass on all three, no sideways scroll. Contrast with the sun at its first and middle stops, and on the course. Layout and shell checks.

## Not checked
- A real iPhone.
- Smoothness of this version. The first version held 60 frames a second with the processor slowed four times; this one draws more.
- The fallback without WebGL2, and reduced motion, by eye.
- The whole unit suite passed (1,318) just before the database fix; after it, only the new test was run.

## Next step
1. The owner's look decides: keep the direction, or what to change.
2. Try it on a real iPhone, then measure smoothness: `.data/smooth.mts`.
3. Before a merge: `CONTROLS.md` (missing), the full checks again (`npx vitest run --maxWorkers=3`, because more workers go past the 8 GB cap), an independent review, then a pull request.
4. Then the rest of the app, one group of pages at a time, English first.

Known: `check:follow` still looks for a Portuguese page that was withdrawn in December. Its test needs updating; the page is fine.
