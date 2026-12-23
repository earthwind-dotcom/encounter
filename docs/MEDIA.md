# Media standard: lesson films, session talks and audio

Every lesson can carry one film or talk, shown above its passage, in the site's own player. There
are two kinds:

- **A film** (the session films, and any lesson's video). See "Lesson films" below.
- **A talk** (audio, or a person speaking to camera). The rest of this page is its standard. It
  comes from Irwin's Worship Tech and Digital Media coursework at Life Pacific and from the player
  already built (`src/components/lms/README.md`).

## Lesson films

**Where they live.** In our own storage bucket at Cloudflare (R2), `encounter-media`, which answers
at `https://media.encounter.understaffed.tech`. Irwin chose this on 2026-12-22 over YouTube, which
can put an advertisement before a film and suggests other people's videos after it. The same films
can still be posted on YouTube or anywhere else for reach; a lesson does not play them from there.

**Two shapes.** Every film has a wide (16:9) cut. A film may also have a tall (9:16) cut of the
same film at the same length. A phone held upright plays the tall cut, in a tall frame; every other
screen plays the wide one. Turn the phone and the other cut takes over at the same moment. The
place a reader stopped is shared by both. A shorter cut made for Reels is not a lesson's tall cut;
`npm run film:upload` refuses a tall cut that is not as long as the wide one.

**Nothing is asked of the bucket until the reader presses play.** The lesson shows the film's
poster and a play button in a bar under it; both, and the captions, are files on this site. The
bucket's address is the only outside address the site's Content-Security-Policy lets sound or video
come from (`media-src` in `next.config.ts`), and none of our cookies reach it. The privacy page
says both in plain words (`procCloudflare`). Three things hold it to that:
`tests/lesson-video.test.ts` (the frontmatter rules, the policy, how the player and the cookies are
built), `npm run check:video` (a real browser: no request leaves the site before play), and the
frontmatter rules themselves, which refuse a film kept anywhere else.

**Putting a film on a lesson**

1. Export the film as an MP4: H.264 picture, AAC sound, "fast start" on. 720p at about 1.5 Mbps
   (11 MB a minute) is plenty for the paper films; 1080p is fine. Keep a file under 300 MB.
2. Upload it. This checks the files, sends them, and prints the block for step 5:

   ```sh
   npm run film:upload -- session-01 --wide ~/films/session-01-wide.mp4 --tall ~/films/session-01-tall.mp4
   ```

   Leave `--tall` out for a film with one shape. `--dry` checks without sending. It needs `ffprobe`
   (`brew install ffmpeg`) and a Cloudflare sign-in on the machine (`npx wrangler login`).
3. Put the posters in `public/media/`: `session-01.jpg` (16:9, 1920 by 1080) and, with a tall cut,
   `session-01.tall.jpg` (9:16, 1080 by 1920), each a JPEG under about 400 KB. The film's title
   cards work as they are: nothing is drawn over a poster. A film with one shape may go without a
   poster, and the lesson's title stands in on a plain field.
4. Put the captions in `public/media/` as WebVTT (`session-01.en.vtt`): the script corrected to
   what is said, checked by hand. One file serves both cuts. A film without captions does not go on
   a lesson; the frontmatter rules refuse it. Captions are on when the film starts, and the
   player's own button turns them off.
5. Paste the block into the lesson's frontmatter (`content/course/session-NN.md`,
   `content/study/lesson-NN.md`):

   ```yaml
   media:
     kind: video
     src: https://media.encounter.understaffed.tech/films/session-01.wide.3fa9c1d2.mp4
     tall: https://media.encounter.understaffed.tech/films/session-01.tall.77aa01bc.mp4
     poster: /media/session-01.jpg
     tallPoster: /media/session-01.tall.jpg
     captions: /media/session-01.en.vtt
     minutes: 8
   ```

6. **Another language.** Each language's file carries its own block, so a Spanish film goes in
   `session-NN.es.md` (`npm run film:upload -- session-01.es ...`). To show the English film on a
   Spanish page until then, put the same block in the translation's file with a Spanish captions
   file (`captions: /media/session-01.es.vtt`): it plays with Spanish subtitles from the start.
7. `npm run check:content`, then start the site and run `npm run check:video` (it opens every
   lesson that has a film, and asks the bucket whether each file is really there). Press play on a
   real phone too, upright and on its side.

**The bucket.** `encounter-media` is in Irwin's Cloudflare account, with `understaffed.tech`.
Storage is free up to 10 GB across the account's buckets, then about 2 cents a gigabyte a month;
Cloudflare does not charge for sending the files. A film's name carries a fingerprint of the file
(`session-01.wide.3fa9c1d2.mp4`), so a file is never changed in place and browsers keep it for a
year. A new export is a new name: upload it, paste the new block, and delete the old file once no
lesson points at it (`npx wrangler r2 object delete encounter-media/films/<file> --remote`). The
bucket's other public address (`r2.dev`) is off.

**Taking a film down.** Deleting the file is not enough by itself: Cloudflare keeps copies near
viewers so films start fast, and a copy goes on answering at the film's address after the file is
gone. To take a film down for good, take the block out of the lesson, delete the file, then clear
its address from Cloudflare's cache (dashboard: understaffed.tech, Caching, Configuration, Custom
Purge, paste the film's full address). Seen and done on 2026-12-22 with the test clips.

**The voice.** "Who speaks" below was written for talks: a real, named person, no synthetic voice.
Irwin has said a synthetic voice can be acceptable for the films if it is top quality (2026-12-22).
That rule's wording for films is his to settle here before the first film goes on a lesson page.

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
| Name | `/media/session-01.en.m4a` | uploaded with `npm run film:upload` (above); `/media/session-01.jpg` poster, `/media/session-01.en.vtt` captions |

Music: none, or music we own or that is licensed for this use, credited on the page. No
copyrighted worship songs.

## Publishing

1. Put an audio talk under `public/media/`. A video talk goes in the bucket like a film ("Putting
   a film on a lesson" above).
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
- Lesson films: the player and the bucket are built, on both lesson pages, `/course/[n]` and
  `/study/[n]` (2026-12-22). No film is attached yet; the films themselves are made in
  `~/Projects/encounter-films`.
