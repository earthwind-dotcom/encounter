# Media standard: lesson films, session talks and audio

Every lesson can carry one film or talk, shown above its passage. There are two kinds:

- **A film on YouTube** (the session films, and any lesson's video). See "Lesson films on YouTube"
  below. This is where video goes (Irwin, 2026-12-22: YouTube, for reach).
- **A talk we host ourselves** (audio, or a video file). The rest of this page is its standard. It
  comes from Irwin's Worship Tech and Digital Media coursework at Life Pacific and from the player
  already built (`src/components/lms/README.md`).

## Lesson films on YouTube

**One film, one shape.** Each lesson has one landscape (16:9) film, and every screen plays the same
one: a phone plays it in the page, and turns to fill the screen from the player's own full-screen
button. There is no vertical cut for lessons (Irwin, 2026-12-22).

**Nothing loads from YouTube until the reader presses play.** The lesson shows our own poster and a
play button. Pressing it brings in YouTube's privacy-enhanced player (`youtube-nocookie.com`), the
only outside address the site's Content-Security-Policy lets a frame come from. The privacy page
says so in plain words (`procYouTube`), and the line under each film repeats it. Three things hold
that promise: `tests/lesson-video.test.ts` (the schema, the policy, and that YouTube's addresses are
written in one file only), `npm run check:video` (a real browser: no request leaves the site before
play), and the schema, which refuses a poster that is not on this site.

**Putting a film on a lesson**

1. Upload it to the Encounter channel on YouTube. Settings: **not made for kids**, **embedding
   allowed** (the default), Public or Unlisted. Upload the captions file (checked by hand, the
   script corrected to what is said), in every language the film has. A film without captions does
   not go on a lesson.
2. Put its poster in `public/media/` (for example `public/media/session-01.jpg`): 16:9, 1920 by
   1080, a JPEG under about 400 KB. The film's title card works as it is: nothing is drawn over the
   poster, the play button sits in a bar under it. Never use one of YouTube's own thumbnails; the
   schema refuses it. With no poster the lesson's title stands in on a plain field.
3. Add the block to the lesson's frontmatter (`content/course/session-NN.md`,
   `content/study/lesson-NN.md`). The id is the 11 characters after `watch?v=`:

   ```yaml
   media:
     kind: youtube
     id: aqz-KE-bpKQ
     poster: /media/session-01.jpg
     minutes: 8
   ```

4. **Another language.** Each language's file carries its own block, so a Spanish film goes in
   `session-NN.es.md`. To show the English film on a Spanish or Portuguese page until then, upload
   that language's subtitles to YouTube, put the same block in the translation's file and add
   `subtitles: true`: the player then starts with subtitles on, in the page's language.
5. `npm run check:content`, then start the site and run `npm run check:video` (it opens every lesson
   that has a film). Press play on a real phone too: on an iPhone the player may ask for a second
   tap, which is YouTube's rule for sound, not a fault.

**What YouTube adds that we do not control.** YouTube may show an advertisement before a film, and
suggests more films when one ends (`rel=0` keeps those to our own channel). Readers who would sooner
watch there have "Watch on YouTube" beside the play button.

**The voice.** "Who speaks" below was written for talks: a real, named person, no synthetic voice.
Irwin has said a synthetic voice can be acceptable for the films if it is top quality (2026-12-22).
That rule's wording for films is his to settle here before the first film goes on a lesson page.

## Talks we host

## What a talk is

- **One idea, 5 to 8 minutes.** The session's driving question, the text, what we know (with the
  confidence labels said aloud), and the practice. Not a sermon. The group's conversation is the
  main event; the talk sets it up.
- **Scripted, then spoken.** Write the script first (`docs/talks/session-NN.md`). Read it aloud
  twice before recording and cut anything you trip on. Spoken sentences are shorter than written
  ones.
- **Says the labels.** "Nearly all scholars, believing or not, agree..." for *consensus*; "most
  scholars, with a real minority who disagree..." for *strong majority*; "this one is debated..."
  for *debated*; "here's our read, and you can weigh it..." for *our read*.
- **Ends with a next step.** Every talk ends with the session's practice, said plainly. No talk
  ends on a feeling alone.
- **Same rules as the text.** No claim the session doesn't make, no invented citation, nothing
  pastoral that needs a real person (point to /talk instead).

## Who speaks

- A real person, named on the page. Irwin first; facilitators later, with their written OK.
- **No synthetic voice goes live**, and no voice clone. A computer-read "scratch track" is fine for
  checking timing and the script, and stays off the site.
- Anyone else heard or seen (a second voice, a group in the background) gives written consent
  first, and can withdraw it. No congregants' stories, no faces of minors.

## Recording

**Room.** A small room with soft things in it (couch, curtains, a closet of clothes) beats a big
bare one. Turn off fans, fridges and notifications. Record a few seconds of the silent room first.

**Microphone.** Any decent USB or XLR dynamic mic, a hand's width (10 to 15 cm) from the mouth,
slightly off-axis to avoid pops. A phone in a quiet closet is acceptable for a first talk.

**Levels.** Peaks around -12 dBFS while recording, never clipping. Leave headroom; loudness gets
set afterwards.

**Video (optional).** Eye-level camera, light from the front and side (a window works), plain
background. Landscape 16:9. Audio quality matters more than picture.

## Delivery files

| | Audio talk | Video talk |
|---|---|---|
| Format | AAC in `.m4a`, mono, 96 to 128 kbps, 44.1 or 48 kHz | H.264 `.mp4`, 1080p (and 720p if bandwidth matters), AAC audio |
| Loudness | -16 LUFS integrated, true peak no higher than -1 dBTP | same for the audio track |
| Accessibility | a transcript (the script, corrected to what was said) linked on the page | WebVTT captions, required, checked by hand |
| Name | `/media/session-01.en.m4a` | `/media/session-01.en.mp4`, `.jpg` poster, `.en.vtt` captions |

Music: none, or music we own or that is licensed for this use, credited on the page. No
copyrighted worship songs.

## Publishing

1. Put the files under `public/media/` (or the storage bucket once there are many; only `src`
   changes, and the bucket's address then has to be let in by `media-src` in `next.config.ts`).
2. Add the `media` block to the session's frontmatter:

   ```yaml
   media:
     kind: audio
     src: /media/session-01.en.m4a
     minutes: 7
   ```

3. Check it on a phone: plays, resumes, speed control, captions or transcript.
4. One person who didn't record it listens all the way through before it merges.

Spanish and Portuguese talks are recorded by native speakers, not dubbed or machine-voiced. Until
then a Spanish or Portuguese page shows no talk.

## Status

- Script for Session 1: `docs/talks/session-01.md` (2026-11-30). Waiting on Irwin to record it.
- Lesson films: the YouTube player is built and on both lesson pages, `/course/[n]` and `/study/[n]`
  (2026-12-22). No film is attached yet; the films themselves are made in `~/Projects/encounter-films`.
