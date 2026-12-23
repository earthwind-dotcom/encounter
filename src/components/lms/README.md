# LMS components

The course experience, written so it can run a course other than Encounter's. The first planned
reuse is a video course of about 50 lessons. Nothing in this folder imports Encounter content,
copy or server actions: a page maps its own content into the shapes in `types.ts`, passes labels
in, and passes the actions that save progress in as props. An eslint rule (`eslint.config.mjs`)
fails the build if a file here imports `@/app/*` or `@/lib/i18n`; `Lang` lives in `types.ts`.

| Component | What it does |
|---|---|
| `LessonPage` | One lesson page for any course (server component): header, the question, the locked preview and join card, or the reader with `before` / `passage` / `aside` / `sheet` / `after` slots, the end card and print. `/course/[n]` and `/study/[n]` are adapters over it; labels are one `LessonPageLabels` object built in each route's `copy.ts`. |
| `CourseOutline` | Rail beside a lesson: modules, lessons, ticks, progress bar. Collapses to a panel on phones. Pass `key={currentId}`. |
| `LessonReader` | The lesson reader's frame (L4): a step rail (sticky on desktop; a row in the top bar plus a sheet on phones) lit by scroll-spy, docked autosaving notes, and j/k between steps. Feed it `readerEntries()` (src/lib/reader-entries.ts). |
| `LessonMedia` | Video or audio talk: native controls, captions track, resume where you stopped (localStorage), speed, `onMostlyDone` at 90%. |
| `LessonYouTube` | A film on YouTube behind your own poster: the play button sits in a bar under the picture, and YouTube's privacy-enhanced player is asked for only when the reader presses it. `youtube.ts` holds the addresses; the host's Content-Security-Policy must let `YOUTUBE_EMBED_ORIGIN` in as a frame. |
| `LessonComplete` | End-of-lesson panel: one action ("Done, next lesson", then "Next: <title>"); moves on only after a confirmed save and announces it. A phone bar with prev / the same action / next, which hides while the end card is on screen, while scrolling down and while typing. |
| `step-signal.ts` | Tells the phone bar which step the reader is on: its centre button reads "Next step" (jumps to the next step) until the last step, then "Finish". Finishing shows a done state for `DONE_STATE_MS` (650ms) before moving on, the last lesson to the host's `finishHref`. |
| `JourneyTrack` | The whole course as one path of nodes, done ones filled and the next one glowing. For the course home. |
| `PracticeCheckin`, `PracticeCalendar` | "I did it today" with a seven-day strip and streak; a four-week grid for the dashboard. |
| `PrintButton` | Prints the lesson as a handout (see `@media print` in `globals.css`). |

## What a host app provides

- **Progress**, passed in as props (types in `types.ts`): `toggle` on `LessonComplete`
  (`toggleProgress(itemKey, done)`), `log` on `PracticeCheckin` (`logPractice(itemKey, day, on)`),
  and `actions: { saveNote, saveStep }` on `LessonReader`. Encounter's are the server actions in
  `src/app/actions.ts`, over the `progress`, `notes`, `practice_log` and `last_visited` tables.
- **Tokens**: the CSS variables at the top of `globals.css` (`--accent`, `--gold`, `--ok`, `--glass*`,
  `--rule*`, `--ink*`) and the `.glass`, `.glass-strong`, `.btn`, `.pill`, `.kicker` classes. Re-skin a
  course by redefining the tokens; the components only use the variables.
- **A course registry entry** (below): the adapter from content to `OutlineModule[]` lives there.

## Lesson media

Lessons take an optional `media` block in their frontmatter. A film on YouTube, which is where
Encounter's lesson videos live (docs/MEDIA.md):

```yaml
media:
  kind: youtube
  id: aqz-KE-bpKQ                     # the 11 characters after watch?v=
  poster: /media/lesson-01.jpg        # your own 16:9 picture, shown until play
  subtitles: true                     # optional: subtitles on from the start, in the page's language
  minutes: 8
```

Or a file you host:

```yaml
media:
  kind: video            # or audio
  src: /media/lesson-01.mp4
  poster: /media/lesson-01.jpg
  captions: /media/lesson-01.en.vtt   # required for video
  minutes: 8
```

**YouTube** costs nothing to serve and puts the films where people already look for them. The
price is a third party: so the poster is yours, nothing is asked of YouTube until the reader
presses play, and the host's privacy notice says what YouTube learns then. One landscape film
serves every screen. A course of ~50 videos fits this as it is.

**Hosting the files yourself** (or on a storage bucket / CDN you control), as H.264 MP4 at 1080p and
720p if bandwidth matters, means no third-party player, tracking or ads, and resume and the 90%
signal work. Every hosted video ships with a WebVTT captions file. Cloudflare R2 is the likely home
for many files; only `src` changes, plus `media-src` in the host's Content-Security-Policy.

The host picks between the two players from the block's `kind` (Encounter:
`src/components/lesson-talk.tsx`) and puts the result in `LessonPage`'s `before` slot.

## Adding a course: the one place it plugs in

Every course is one entry in the course registry, `src/lib/courses.ts`, plus its content adapter
in `src/lib/courses-content.ts` (TypeScript won't build until both exist):

1. **`src/lib/courses.ts`**: `{ keyPrefix, basePath, finishHref, practice, tone, labels }`. The prefix
   becomes its progress keys (`video:12`); never change it once people have progress.
2. **`src/lib/courses-content.ts`**: `units(lang)` (its lessons in course order, one week each) and
   `outline(lang, done)` (the `OutlineModule[]` the outline and journey track draw).
3. **A route** at `basePath/[n]` that reads a lesson and renders `<LessonPage>`, with a `copy.ts`
   building its `LessonPageLabels`, and a milestone page at `finishHref`. Add both routes to
   `src/lib/authz-matrix.ts`.

From the registry alone, with no other change: the progress, practice and note actions accept the
new keys (`ITEM_KEY`), "Pick up where you left off" keeps a place in it, the member home shows its
progress ring, and a group can pick it and see its own grid (`src/lib/group-course.ts`,
`cohorts.course`).

## Running it for another ministry

Fork-free reuse (one app, several courses) is the registry above. A separate deployment for
another organization still starts from this repo:

1. Keep `src/components/lms`, `src/lib/{courses,courses-content,auth,db,migrations,session,email,practice,repo}.ts`.
2. Replace `content/` and the registry entries.
3. Redefine the color tokens and fonts for the new brand.
4. Keep the rules that make it trustworthy: a public front door that shows what's inside, a free
   account for the depth (the rule is in `src/lib/access.ts`), no third-party scripts.
