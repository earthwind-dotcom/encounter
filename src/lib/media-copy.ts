import type { UiCopy } from './i18n';

/**
 * The words around a lesson's talk or film, in all three languages (src/components/lesson-talk.tsx).
 * `notice` is a promise the privacy page repeats (procYouTube): change one, change the other.
 */
export const MEDIA_COPY = {
  speed: { en: 'Playback speed', es: 'Velocidad', pt: 'Velocidade' },
  resumed: { en: 'Picked up where you stopped', es: 'Sigues donde te quedaste', pt: 'Continuando de onde parou' },
  captions: { en: 'Captions', es: 'Subtítulos', pt: 'Legendas' },
  video: { en: 'Video', es: 'Video', pt: 'Vídeo' },
  play: { en: 'Play the video', es: 'Reproducir el video', pt: 'Reproduzir o vídeo' },
  min: { en: 'min', es: 'min', pt: 'min' },
  notice: {
    en: 'Plays from YouTube. Nothing loads from YouTube until you press play.',
    es: 'Se reproduce desde YouTube. Nada se carga desde YouTube hasta que presiones reproducir.',
    pt: 'O vídeo é reproduzido pelo YouTube. Nada é carregado do YouTube até você apertar o play.',
  },
  watchOn: { en: 'Watch on YouTube', es: 'Ver en YouTube', pt: 'Ver no YouTube' },
} satisfies UiCopy;
