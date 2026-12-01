# Media standard: session talks and audio

Every session of The Course, and later every Hard Question, can carry one short talk. This page is
the standard a talk meets before it goes live. It comes from Irwin's Worship Tech and Digital Media
coursework at Life Pacific and from the player already built (`src/components/lms/README.md`).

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
   changes).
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
