import { pick, type Lang } from '@/lib/i18n';
import { STEP_WORD } from '@/lib/annotate';
import { BAR } from '@/lib/finish';
import type { LessonPageLabels } from '@/components/lms/lesson-page';

/**
 * Interface strings for On Its Own Terms, in all three languages. The lessons themselves
 * are English until a translation is reviewed; the index and each lesson say so.
 */
export const STUDY_COPY = {
  course: { en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  listen: { en: 'Listen to this lesson', es: 'Escucha esta lección', pt: 'Ouça esta lição' },
  lessons: { en: 'lessons', es: 'lecciones', pt: 'lições' },
  done: { en: 'done', es: 'hechas', pt: 'feitas' },
  of: { en: 'of', es: 'de', pt: 'de' },
  step: { en: 'Step', es: 'Paso', pt: 'Passo' },
  /** A lesson in a short part (Prophecy and apocalyptic) walks all four steps on one passage. */
  allSteps: { en: 'All four steps', es: 'Los cuatro pasos', pt: 'Os quatro passos' },
  show: { en: 'Show', es: 'Ver', pt: 'Ver' },
  hide: { en: 'Hide', es: 'Ocultar', pt: 'Ocultar' },
  minRead: { en: 'min read', es: 'min de lectura', pt: 'min de leitura' },
  question: { en: 'The question', es: 'La pregunta', pt: 'A pergunta' },
  readText: { en: 'Read the text', es: 'Lee el texto', pt: 'Leia o texto' },
  readAll: { en: 'Read all', es: 'Leer todo', pt: 'Ler tudo' },
  fold: { en: 'Fold', es: 'Mostrar menos', pt: 'Recolher' },
  example: { en: 'worked example', es: 'ejemplo resuelto', pt: 'exemplo resolvido' },
  yours: { en: 'your passage', es: 'tu pasaje', pt: 'sua passagem' },
  inThisLesson: { en: 'In this lesson', es: 'En esta lección', pt: 'Nesta lição' },
  yourNotebook: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  openNotebook: { en: 'Open the whole notebook', es: 'Abrir todo el cuaderno', pt: 'Abrir o caderno inteiro' },
  autosave: { en: 'Saves as you type. Private to you: stored on our server, never shared.', es: 'Se guarda mientras escribes. Privado: se guarda en nuestro servidor y nunca se comparte.', pt: 'Salva enquanto você digita. Privado: fica no nosso servidor e nunca é compartilhado.' },
  indent: { en: 'Indent', es: 'Aumentar sangría', pt: 'Aumentar recuo' },
  outdent: { en: 'Outdent', es: 'Disminuir sangría', pt: 'Diminuir recuo' },
  tabHint: { en: 'Tab indents a line, Shift+Tab outdents. Press Esc, then Tab, to leave the box.', es: 'Tab agrega sangría a una línea y Mayús+Tab la quita. Pulsa Esc y luego Tab para salir del cuadro.', pt: 'Tab recua uma linha e Shift+Tab desfaz. Aperte Esc e depois Tab para sair da caixa.' },
  pickFirst: { en: 'First, choose your passage', es: 'Primero, elige tu pasaje', pt: 'Primeiro, escolha sua passagem' },
  pickWhy: {
    en: 'The lessons work through Mark 2:1–12 as an example. You do the same steps on a passage of your own, so the examples never hand you the answers. By the last lesson your notebook is a full study of it, written by you.',
    es: 'Las lecciones trabajan Marcos 2:1–12 como ejemplo. Tú haces los mismos pasos con un pasaje propio, así los ejemplos nunca te dan las respuestas. Al final, tu cuaderno es un estudio completo, escrito por ti.',
    pt: 'As lições trabalham Marcos 2:1–12 como exemplo. Você faz os mesmos passos com uma passagem sua, assim os exemplos nunca entregam as respostas. Na última lição, seu caderno é um estudo completo, escrito por você.',
  },
  suggested: { en: 'Pick a scene from Mark', es: 'Elige una escena de Marcos', pt: 'Escolha uma cena de Marcos' },
  recommended: { en: 'Good first choice', es: 'Buena primera opción', pt: 'Boa primeira escolha' },
  other: { en: 'Another passage', es: 'Otro pasaje', pt: 'Outra passagem' },
  placeholder: { en: 'e.g. Luke 15:11–32', es: 'p. ej. Luke 15:11–32', pt: 'ex.: Luke 15:11–32' },
  start: { en: 'Start my notebook', es: 'Empezar mi cuaderno', pt: 'Começar meu caderno' },
  invalid: {
    en: 'We couldn’t find that passage. Write it like “Luke 15:11–32”, one passage, up to 60 verses.',
    es: 'No encontramos ese pasaje. Escríbelo como “Luke 15:11–32”: un pasaje, hasta 60 versículos.',
    pt: 'Não encontramos essa passagem. Escreva como “Luke 15:11–32”: uma passagem, até 60 versículos.',
  },
  // One set of completion words everywhere: "Mark as done", "Done", "Done, next ...".
  markComplete: { en: 'Mark as done', es: 'Marcar como hecha', pt: 'Marcar como feita' },
  completeContinue: { en: 'Done, next lesson', es: 'Hecha, siguiente lección', pt: 'Feita, próxima lição' },
  completed: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  signIn: { en: 'Save your progress free', es: 'Guarda tu avance gratis', pt: 'Salve seu progresso grátis' },
  endOf: { en: 'End of lesson', es: 'Fin de la lección', pt: 'Fim da lição' },
  finished: { en: 'You’ve finished On Its Own Terms.', es: 'Terminaste En sus propios términos.', pt: 'Você terminou Nos termos dela.' },
  finishedHint: { en: 'The last lesson. Mark it as done to finish the course.', es: 'La última lección. Márcala como hecha para terminar el curso.', pt: 'A última lição. Marque como feita para terminar o curso.' },
  next: { en: 'Next', es: 'Siguiente', pt: 'Próxima' },
  progressError: { en: 'That didn’t save. You may need to sign in again.', es: 'No se guardó. Quizá tengas que entrar de nuevo.', pt: 'Não foi salvo. Talvez você precise entrar de novo.' },
  retry: { en: 'Try again', es: 'Intentar de nuevo', pt: 'Tentar de novo' },
  finishLabel: { en: 'Look back on the course', es: 'Ver tu recorrido', pt: 'Ver seu percurso' },
  completeLast: { en: 'Done, finish the course', es: 'Hecha, terminar el curso', pt: 'Feita, terminar o curso' },
  prev: { en: 'Previous', es: 'Anterior', pt: 'Anterior' },
  print: { en: 'Print this lesson', es: 'Imprimir esta lección', pt: 'Imprimir esta lição' },
  startFree: { en: 'Start with Lesson 1, free and open', es: 'Empieza con la lección 1, abierta y gratis', pt: 'Comece pela lição 1, aberta e grátis' },
} as const;

/** The lesson shell's words for a On Its Own Terms lesson (src/components/lms/lesson-page.tsx). */
export function studyLessonLabels(lang: Lang, last: boolean): LessonPageLabels {
  const C = STUDY_COPY;
  return {
    question: pick(C.question, lang),
    steps: pick(C.inThisLesson, lang),
    start: pick(C.startFree, lang),
    print: pick(C.print, lang),
    stepWord: STEP_WORD[lang],
    complete: {
      complete: pick(last ? C.completeLast : C.markComplete, lang),
      completeContinue: pick(C.completeContinue, lang),
      completed: pick(C.completed, lang),
      undo: pick(C.completed, lang),
      signInToTrack: pick(C.signIn, lang),
      endOf: pick(C.endOf, lang),
      finished: pick(C.finished, lang),
      finishedHint: pick(C.finishedHint, lang),
      next: pick(C.next, lang),
      prev: pick(C.prev, lang),
      saveError: pick(C.progressError, lang),
      retry: pick(C.retry, lang),
      finishLabel: pick(C.finishLabel, lang),
      nextStep: pick(BAR.nextStep, lang),
      finish: pick(BAR.finish, lang),
    },
  };
}
