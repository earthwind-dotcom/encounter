import { pick, type Lang } from '@/lib/i18n';
import { STEP_WORD } from '@/lib/annotate';
import { BAR } from '@/lib/finish';
import type { LessonPageLabels } from '@/components/lms/lesson-page';

/** Interface strings for a session of Come and See (src/app/[lang]/course/[n]/page.tsx), in all three languages. */
export const SESSION = { en: 'Session', es: 'Sesión', pt: 'Sessão' };
export const UNIT = { en: 'Part', es: 'Parte', pt: 'Parte' };

export const L = {
  outline: { en: 'The course', es: 'El curso', pt: 'O curso' },
  done: { en: 'done', es: 'hechas', pt: 'feitas' },
  of: { en: 'of', es: 'de', pt: 'de' },
  min: { en: 'min', es: 'min', pt: 'min' },
  show: { en: 'Show', es: 'Ver', pt: 'Ver' },
  hide: { en: 'Hide', es: 'Ocultar', pt: 'Ocultar' },
  steps: { en: 'In this session', es: 'En esta sesión', pt: 'Nesta sessão' },
  practice: { en: 'This week’s practice', es: 'La práctica de esta semana', pt: 'A prática desta semana' },
  nextStep: { en: 'Carry it into the week', es: 'Llévalo contigo esta semana', pt: 'Leve isso pela semana' },
  did: { en: 'I did it today', es: 'Lo hice hoy', pt: 'Fiz hoje' },
  didToday: { en: 'Done today', es: 'Hecho hoy', pt: 'Feito hoje' },
  streakDays: { en: 'days running', es: 'días seguidos', pt: 'dias seguidos' },
  thisWeek: { en: 'Last seven days', es: 'Últimos siete días', pt: 'Últimos sete dias' },
  print: { en: 'Print this session', es: 'Imprimir esta sesión', pt: 'Imprimir esta sessão' },
  // One set of completion words everywhere: "Mark as done", "Done", "Done, next ...".
  complete: { en: 'Mark as done', es: 'Marcar como hecha', pt: 'Marcar como feita' },
  completeContinue: { en: 'Done, next session', es: 'Hecha, siguiente sesión', pt: 'Feita, próxima sessão' },
  completed: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  undo: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  signIn: { en: 'Save your progress free', es: 'Guarda tu avance gratis', pt: 'Salve seu progresso grátis' },
  endOf: { en: 'End of session', es: 'Fin de la sesión', pt: 'Fim da sessão' },
  finished: { en: 'You’ve finished the course.', es: 'Terminaste el curso.', pt: 'Você terminou o curso.' },
  finishedHint: { en: 'The last session. Mark it as done to finish the course.', es: 'La última sesión. Márcala como hecha para terminar el curso.', pt: 'A última sessão. Marque como feita para terminar o curso.' },
  next: { en: 'Next', es: 'Siguiente', pt: 'Próxima' },
  prev: { en: 'Previous', es: 'Anterior', pt: 'Anterior' },
  saveError: { en: 'That didn’t save. You may need to sign in again.', es: 'No se guardó. Quizá tengas que entrar de nuevo.', pt: 'Não foi salvo. Talvez você precise entrar de novo.' },
  retry: { en: 'Try again', es: 'Intentar de nuevo', pt: 'Tentar de novo' },
  finishLabel: { en: 'Look back on the course', es: 'Ver tu recorrido', pt: 'Ver seu percurso' },
  completeLast: { en: 'Done, finish the course', es: 'Hecha, terminar el curso', pt: 'Feita, terminar o curso' },
  speed: { en: 'Playback speed', es: 'Velocidad', pt: 'Velocidade' },
  resumed: { en: 'Picked up where you stopped', es: 'Sigues donde te quedaste', pt: 'Continuando de onde parou' },
  captions: { en: 'Captions', es: 'Subtítulos', pt: 'Legendas' },
  listen: { en: 'Listen to this session', es: 'Escucha esta sesión', pt: 'Ouça esta sessão' },
  studyPassage: { en: 'Study this passage word by word', es: 'Estudia este pasaje palabra por palabra', pt: 'Estude esta passagem palavra por palavra' },
  question: { en: 'The question', es: 'La pregunta', pt: 'A pergunta' },
  startFree: { en: 'Start with Session 1, free and open', es: 'Empieza con la sesión 1, abierta y gratis', pt: 'Comece pela sessão 1, aberta e grátis' },
} satisfies Record<string, Record<Lang, string>>;

/** The lesson shell's words for a session (src/components/lms/lesson-page.tsx). */
export function courseLessonLabels(lang: Lang, last: boolean): LessonPageLabels {
  return {
    question: pick(L.question, lang),
    steps: pick(L.steps, lang),
    start: pick(L.startFree, lang),
    print: pick(L.print, lang),
    stepWord: STEP_WORD[lang],
    complete: {
      complete: pick(last ? L.completeLast : L.complete, lang),
      completeContinue: pick(L.completeContinue, lang),
      completed: pick(L.completed, lang),
      undo: pick(L.undo, lang),
      signInToTrack: pick(L.signIn, lang),
      endOf: pick(L.endOf, lang),
      finished: pick(L.finished, lang),
      finishedHint: pick(L.finishedHint, lang),
      next: pick(L.next, lang),
      prev: pick(L.prev, lang),
      saveError: pick(L.saveError, lang),
      retry: pick(L.retry, lang),
      finishLabel: pick(L.finishLabel, lang),
      nextStep: pick(BAR.nextStep, lang),
      finish: pick(BAR.finish, lang),
    },
  };
}
