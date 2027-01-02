# Handoff: the full look (branch `concept/full-look`)

Three sample screens, not merged and not live: the member home, the course cover and a session. Updated 2027-01-02.
**The direction is decided: keep it** (the owner, 2027-01-02). `main` is merged in up to #140.
This repo is public, so the owner's notes, the picture page and the plan are in the private vault note "App Remodel", step 4b.

## What's done
- **Home:** the thirteen sessions are one strand of glass and the sun is a bead you hold. Dragging it changes the light, the big readout, the card and the steps. Tap a bead, or use the arrow keys, Home and End. Letting go drops light into the card.
- **Course cover:** the four title sentences with each part's sessions as joined drops. Further down, each part is a strand over its own place.
- **Session:** the question in glass, the steps as a strand on wide screens, then plain paper for reading. No words changed.
- **Light theme** is a clear morning with dark ink. **Dark theme** is the hour before dawn.
- **The light home photo has its own color now** (2027-01-02). A pale veil over the pre-dawn photo had turned it grey. `public/photos/land/arbel-morning*.webp` is the same frame graded for daylight: in OKLab, shadows lifted to a floor of .49, curve .88, color times 1.45 with a soft limit at .12. `LAND.arbel.day` in `scenes.ts` points at it, and `sky()` in `land.tsx` switches it when a theme is picked by hand. The first screen's photo also stays whole now: the next place comes up after it.

## Round 3 (2027-01-02), from an independent read
- **The arc's words** stay on one line each and clear of the numbers: `fit()` in `hand.ts` measures them against the arc, makes the large line smaller if it would touch, and lifts a greeting that can't fit above the arc.
- **All thirteen done:** the arc says "All thirteen", and the cover has a button to the last page.
- **Credits** link each license to its deed and name the work on the photo's link. A recolored share-alike photo says our version has the same license.
- **Daylight versions** of the lake, the boat and the synagogue, as Arbel had (`*-morning*.webp`, `day` in `scenes.ts`). The haze beside a part's title fades out with no edge.
- **A locked session** opens in the same place as an open one, with what's inside and the way in on the page of paper.
- **The home's first screen** shows the four parts and how far along each is (wide screens only), not the practice, question and notebook that come further down.
- **With a keyboard** the sun, the card and the steps come first and the thirteen numbers last. A tap on the sun, or Enter, opens its session. The sun rolls to its place once a day (`enc-sun`, kept on the device).
- **Photos:** a small start-up script (`hang` in `land.tsx`, listed in `tests/controls.test.ts`) asks only for the photo of the theme in use, and CSS lays it where the scripts will find it (`crop`), so it doesn't change or jump.
- **Found on the way:** the arc's glass could stay undrawn until something moved. Drawn again now as soon as its canvas shows.
- The local database change that was here is on its own branch, `fix/one-db-pool`.

## Still in the old look
- **On Its Own Terms:** its path (`/study`) and its 40 lessons (`/study/1` and on), open and locked. They are the next group.
- Every other page: Hard Questions, Practices, Library, groups, your pages, sign-in, the facilitator pages.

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

## Checked in round 3, on daf7786 (2027-01-02)
- Types, lint on the changed files, and the production build.
- On that build, signed out: only the photo of the theme in use is asked for, and it stays in one place from the first frame.
- On the dev server, before the last small changes: the arc's words at 320, 360, 390, 820 and 1440 wide, normal and 125% text, a short and a long name, and all thirteen done; phones in Spanish too. Contrast of every line over photo or glass, light and dark, for a member, a visitor and someone who has finished. Keyboard order, tap, drag and Enter on the sun. By eye: no scripts, no WebGL2, reduced motion, print.
- `check:layout` on the production build: 126 page views, and the arc's words clear of its numbers in 30 views.
- The 14 unit test files that touch these pages: 170 tests pass.

**Still to run on this commit:** the full unit suite (a run with two workers was stopped by the 6 GB memory cap before it finished; one worker stays near 1 GB on the files tried), and the browser checks e2e:home, e2e:path, e2e:reader, check:finish, check:shell, check:stage, check:cache, check:follow and check:a11y. Until they pass, this round isn't ready for a pull request. Printing a session leaves out its title, because of the site's own print rule in `globals.css` (`main` does the same).

## Checked in round 2, on a6f80b2 (older code)
- Types, lint (everything git tracks), build. Unit suite: 1,332 passed, 1 skipped.
- Browser checks: home, course path, lesson reader, follow, shell, stage, finish, layout, cache. Accessibility: the full sweep, 384 views, English and Spanish, clean.
- Contrast of every line over photo or glass: the home at all thirteen stops of the sun, and all three screens down the page; light and dark, 390 and 1440. Also once without WebGL2, where the plain frost stands in.
- Smoothness with the processor slowed four times, a steady scroll: 60 frames a second on all three screens at both sizes (`.data/smooth.mts`).
- The right photo for the theme, whether the system or the person picks it.

## Not checked
- A real iPhone, and Safari's engine since the new photo.
- Smoothness while the sun is dragged (only scrolling was measured).
- The suites CI runs besides these: join, groups, forum, course groups, syllabus, video, actions, first night, Claude.

## Next step
1. The checks still to run, above. Then another independent look at round 3, then a pull request. Nothing has been opened yet.
2. Try it on a real iPhone.
3. Then the rest of the app, one group of pages at a time, English first.

`CONTROLS.md` came in with #139 and is left as `main` has it: open pull requests are changing it. Nothing on this branch changes an answer in it.

The unit suite goes past a 6 GB cap with three workers, and once with two. Use `npx vitest run --maxWorkers=1`, and read the log: a capped run can still report exit 0.
