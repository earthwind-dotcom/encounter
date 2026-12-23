import type { UiCopy } from './i18n';

/** The words around a lesson's film or talk, in all three languages (src/components/lesson-talk.tsx). */
export const MEDIA_COPY = {
  speed: { en: 'Playback speed', es: 'Velocidad', pt: 'Velocidade' },
  resumed: { en: 'Picked up where you stopped', es: 'Sigues donde te quedaste', pt: 'Continuando de onde parou' },
  captions: { en: 'Captions', es: 'Subtítulos', pt: 'Legendas' },
  video: { en: 'Video', es: 'Video', pt: 'Vídeo' },
  play: { en: 'Play the video', es: 'Reproducir el video', pt: 'Reproduzir o vídeo' },
  min: { en: 'min', es: 'min', pt: 'min' },
  failed: {
    en: 'The video didn’t load. Check your connection and try again.',
    es: 'El video no se cargó. Revisa tu conexión e inténtalo de nuevo.',
    pt: 'O vídeo não carregou. Verifique sua conexão e tente de novo.',
  },
  retry: { en: 'Try again', es: 'Intentar de nuevo', pt: 'Tentar de novo' },
} satisfies UiCopy;
