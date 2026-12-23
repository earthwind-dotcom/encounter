import { pick, type Lang } from '@/lib/i18n';
import type { LessonMedia } from '@/lib/content';
import { MEDIA_COPY as C } from '@/lib/media-copy';
import { LessonAudio } from '@/components/lms/lesson-audio';
import { LessonFilm } from '@/components/lms/lesson-film';

/**
 * A lesson's film or talk, above its passage, in the site's own player (docs/MEDIA.md). A film
 * plays its wide cut, or its tall cut on a phone held upright when it has one. Every course's
 * lesson page puts this in the `before` slot of LessonPage.
 */
export function LessonTalk({
  media,
  title,
  lang,
  textLang,
  listen,
}: {
  media: LessonMedia;
  /** "Session 1: What are we holding?": the player's name for screen readers. */
  title: string;
  lang: Lang;
  /** The language the lesson's text is in: the film's captions are in it. */
  textLang: Lang;
  /** Over an audio talk: "Listen to this session". */
  listen: string;
}) {
  const t = (k: keyof typeof C) => pick(C[k], lang);
  if (media.kind === 'audio') return <LessonAudio src={media.src} title={title} labels={{ speed: t('speed'), resumed: t('resumed'), listen }} />;
  return (
    <LessonFilm
      src={media.src}
      tall={media.tall}
      poster={media.poster}
      tallPoster={media.tallPoster}
      captions={media.captions}
      captionsLang={textLang}
      title={title}
      minutes={media.minutes}
      labels={{ kicker: t('video'), play: t('play'), min: t('min'), speed: t('speed'), resumed: t('resumed'), captions: t('captions'), failed: t('failed'), retry: t('retry') }}
    />
  );
}
