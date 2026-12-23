import { pick, type Lang } from '@/lib/i18n';
import type { LessonMedia as Media } from '@/lib/content';
import { MEDIA_COPY as C } from '@/lib/media-copy';
import { LessonMedia } from '@/components/lms/lesson-media';
import { LessonYouTube } from '@/components/lms/lesson-youtube';

/**
 * A lesson's talk or film, above its passage: a film on YouTube behind our own poster, or a file we
 * host in the site's own player (docs/MEDIA.md). One landscape film for every screen. Every course's
 * lesson page puts this in the `before` slot of LessonPage.
 */
export function LessonTalk({
  media,
  title,
  lang,
  textLang,
  listen,
}: {
  media: Media;
  /** "Session 1: What are we holding?": the player's name for screen readers. */
  title: string;
  lang: Lang;
  /** The language the lesson's text is in: a hosted talk's captions are in it. */
  textLang: Lang;
  /** Over an audio talk: "Listen to this session". */
  listen: string;
}) {
  if (media.kind === 'youtube') {
    return (
      <LessonYouTube
        id={media.id}
        poster={media.poster}
        title={title}
        minutes={media.minutes}
        subtitles={media.subtitles}
        lang={lang}
        labels={{ kicker: pick(C.video, lang), play: pick(C.play, lang), min: pick(C.min, lang), notice: pick(C.notice, lang), watchOn: pick(C.watchOn, lang) }}
      />
    );
  }
  return (
    <LessonMedia
      kind={media.kind}
      src={media.src}
      poster={media.poster}
      captions={media.captions}
      captionsLang={textLang}
      title={title}
      labels={{ speed: pick(C.speed, lang), resumed: pick(C.resumed, lang), captions: pick(C.captions, lang), listen }}
    />
  );
}
