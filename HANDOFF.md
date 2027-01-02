# Handoff: the full look (branch `concept/full-look`)

Three sample screens, not merged and not live: the member home, the course cover and a session. Updated 2027-01-02.
**The direction is decided: keep it** (the owner, 2027-01-02). `main` is merged in up to #139.
This repo is public, so the owner's notes, the picture page and the plan are in the private vault note "App Remodel", step 4b.

## What's done
- **Home:** the thirteen sessions are one strand of glass and the sun is a bead you hold. Dragging it changes the light, the big readout, the card and the steps. Tap a bead, or use the arrow keys, Home and End. Letting go drops light into the card.
- **Course cover:** the four title sentences with each part's sessions as joined drops. Further down, each part is a strand over its own place.
- **Session:** the question in glass, the steps as a strand on wide screens, then plain paper for reading. No words changed.
- **Light theme** is a clear morning with dark ink. **Dark theme** is the hour before dawn.
- **The light home photo has its own color now** (2027-01-02). A pale veil over the pre-dawn photo had turned it grey. `public/photos/land/arbel-morning*.webp` is the same frame graded for daylight: in OKLab, shadows lifted to a floor of .49, curve .88, color times 1.45 with a soft limit at .12. `LAND.arbel.day` in `scenes.ts` points at it, and `sky()` in `land.tsx` switches it when a theme is picked by hand. The first screen's photo also stays whole now: the next place comes up after it.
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

## Checked on a6f80b2, 2027-01-02 (only this file changed after it)
- Types, lint (everything git tracks), build. Unit suite: 1,332 passed, 1 skipped.
- Browser checks: home, course path, lesson reader, follow, shell, stage, finish, layout, cache. Accessibility: the full sweep, 384 views, English and Spanish, clean.
- Contrast of every line over photo or glass: the home at all thirteen stops of the sun, and all three screens down the page; light and dark, 390 and 1440. Also once without WebGL2, where the plain frost stands in.
- Smoothness with the processor slowed four times, a steady scroll: 60 frames a second on all three screens at both sizes (`.data/smooth.mts`).
- The right photo for the theme, whether the system or the person picks it.

## Not checked
- A real iPhone, and Safari's engine since the new photo.
- Smoothness while the sun is dragged (only scrolling was measured).
- Reduced motion, and the fallback without WebGL2, by eye.
- The suites CI runs besides these: join, groups, forum, course groups, syllabus, video, actions, first night, Claude.

## Next step
1. An independent review of the branch, then a pull request. Nothing has been opened yet.
2. Try it on a real iPhone.
3. Then the rest of the app, one group of pages at a time, English first.

`CONTROLS.md` came in with #139 and is left as `main` has it: open pull requests are changing it. Nothing on this branch changes an answer in it.

The unit suite goes past a 6 GB cap with three workers; `npx vitest run --maxWorkers=2` stays under it.
