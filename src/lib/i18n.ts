export const LANGS = ['en', 'es', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = 'enc_lang';
export const LANG_COOKIE_OPTIONS = { path: '/', maxAge: 365 * 86_400, sameSite: 'lax' } as const;

/**
 * At sign-in, the language to put back in the cookie: the account's saved one, but only when this
 * browser has made no choice of its own (the cookie is the explicit current choice). F86, F94.
 */
export const langToRestore = (cookie: string | undefined, saved: unknown): Lang | null => (isLang(cookie) || !isLang(saved) ? null : saved);
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v);

/**
 * The BCP 47 tag for <html lang>. The Spanish is written for Mexico and the Portuguese for Brazil,
 * and a plain "pt" can make iOS and VoiceOver pick a European voice (F85).
 */
export const HTML_LANG: Record<Lang, string> = { en: 'en', es: 'es-MX', pt: 'pt-BR' };

/** Portuguese is labelled partial until a named native reviewer signs it off (decision P11). */
export const PARTIAL_LANGS: readonly Lang[] = ['pt'];

/** The reader's language from a cookie value and an Accept-Language header: the choice, else the browser's, else English. */
export function langFrom(cookie: string | undefined, acceptLanguage: string | null): Lang {
  if (isLang(cookie)) return cookie;
  for (const part of (acceptLanguage ?? '').split(',')) {
    const code = part.trim().slice(0, 2).toLowerCase();
    if (isLang(code)) return code;
  }
  return 'en';
}

/**
 * UI copy: every interface string exists in every language, so a missing es or pt is an error, not
 * a quiet fall back to English (F192). Write copy objects as `{ en, es, pt }` and type them
 * `UiText` (one string) or `UiCopy` (a table of strings), e.g. `const C = {...} satisfies UiCopy`.
 * tests/ui-copy.test.ts also checks every `{ en: ... }` literal in src/ has es and pt.
 * Content read from content/ (frontmatter titles, translated pages) stays `Localized`, a Partial,
 * because a page can exist before its translation does.
 */
export type UiText = Record<Lang, string>;
export type UiCopy<K extends string = string> = Record<K, UiText>;

/** Pick from a localized record, falling back to English. */
export const pick = (rec: Partial<Record<Lang, string>> | undefined, lang: Lang) => rec?.[lang] ?? rec?.en ?? '';

/**
 * Interface strings. Section and brand names (Encounter, Reflections, Roots, Provenance) stay
 * in English in every language, as they did on Marginalia. Portuguese has not been reviewed
 * by a native speaker; the About page says so.
 */
const dict = {
  tagline: {
    en: 'Meet Jesus again, for the first time.',
    es: 'Conoce a Jesús otra vez, por primera vez.',
    pt: 'Conheça Jesus de novo, pela primeira vez.',
  },
  navHome: { en: 'Home', es: 'Inicio', pt: 'Início' },
  accountSettings: { en: 'Account settings', es: 'Ajustes de la cuenta', pt: 'Ajustes da conta' },
  youPage: { en: 'You: progress and notes', es: 'Tú: avance y notas', pt: 'Você: progresso e notas' },
  yours: { en: 'Yours', es: 'Tu espacio', pt: 'Seu espaço' },
  accountMenu: { en: 'Your menu', es: 'Tu menú', pt: 'Seu menu' },
  navQuestions: { en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' },
  navCourse: { en: 'The Course', es: 'El curso', pt: 'O curso' },
  navStudy: { en: 'Read the Bible', es: 'Leer la Biblia', pt: 'Ler a Bíblia' },
  navLibrary: { en: 'Library', es: 'Biblioteca', pt: 'Biblioteca' },
  navPractices: { en: 'Practices', es: 'Prácticas', pt: 'Práticas' },
  navAbout: { en: 'About', es: 'Acerca de', pt: 'Sobre' },
  navTalk: { en: 'Talk to someone', es: 'Habla con alguien', pt: 'Fale com alguém' },
  signIn: { en: 'Sign in', es: 'Entrar', pt: 'Entrar' },
  signUp: { en: 'Create free account', es: 'Crear cuenta gratis', pt: 'Criar conta grátis' },
  freeAccount: { en: 'free account', es: 'cuenta gratis', pt: 'conta grátis' },
  freeAccountNeeded: { en: 'Free account needed', es: 'Requiere cuenta gratis', pt: 'Requer conta grátis' },
  settings: { en: 'Settings', es: 'Ajustes', pt: 'Ajustes' },
  language: { en: 'Language', es: 'Idioma', pt: 'Idioma' },
  themeLight: { en: 'Light', es: 'Claro', pt: 'Claro' },
  themeDark: { en: 'Dark', es: 'Oscuro', pt: 'Escuro' },
  themeSystem: { en: 'Match my device', es: 'Igual que mi dispositivo', pt: 'Igual ao meu dispositivo' },
  signOut: { en: 'Sign out', es: 'Salir', pt: 'Sair' },
  account: { en: 'Your account', es: 'Tu cuenta', pt: 'Sua conta' },
  theme: { en: 'Theme', es: 'Tema', pt: 'Tema' },
  search: { en: 'Search', es: 'Buscar', pt: 'Buscar' },
  notTranslated: {
    en: '',
    es: 'Esta pieza aún no está traducida. El texto que sigue está en inglés.',
    pt: 'Esta peça ainda não foi traduzida. O texto a seguir está em inglês.',
  },
  // A translation whose English changed after it was stamped (F240, src/lib/source-hash.ts).
  staleTranslation: {
    en: 'The English was updated after this translation.',
    es: 'El texto en inglés se actualizó después de esta traducción, así que puede ir un poco atrás.',
    pt: 'O texto em inglês foi atualizado depois desta tradução, então ela pode estar um pouco atrasada.',
  },
  readEnglish: { en: 'Read the English', es: 'Leer la versión en inglés', pt: 'Ler a versão em inglês' },
  // A badge on an item whose text is still English only.
  inEnglish: { en: '', es: 'En inglés', pt: 'Em inglês' },
  partial: { en: 'partial', es: 'parcial', pt: 'parcial' },
  partialNote: {
    en: 'Portuguese (partial): much of the site is still in English.',
    es: 'Portugués (parcial): buena parte del sitio sigue en inglés.',
    pt: 'Português (parcial): boa parte do site ainda está em inglês.',
  },
  markDone: { en: 'Mark as done', es: 'Marcar como hecho', pt: 'Marcar como feito' },
  done: { en: 'Done', es: 'Hecho', pt: 'Feito' },
  statusDone: { en: 'done', es: 'hecho', pt: 'feito' },
  statusNext: { en: 'up next', es: 'lo siguiente', pt: 'a seguir' },
  skipToContent: { en: 'Skip to content', es: 'Saltar al contenido', pt: 'Pular para o conteúdo' },
  homeLabel: { en: 'Encounter, home', es: 'Encounter, inicio', pt: 'Encounter, início' },
  mainNav: { en: 'Main', es: 'Principal', pt: 'Principal' },
  // The phone menu's list of sections: its own landmark name, so it isn't a second "Main".
  menuNav: { en: 'Site sections', es: 'Secciones del sitio', pt: 'Seções do site' },
  close: { en: 'Close', es: 'Cerrar', pt: 'Fechar' },
  menu: { en: 'Menu', es: 'Menú', pt: 'Menu' },
  signInToTrack: {
    en: 'Sign in to keep your place and your notes.',
    es: 'Entra para guardar tu avance y tus notas.',
    pt: 'Entre para guardar seu progresso e suas notas.',
  },
  // One notebook: notes on any page and the Reading the Bible Well study live under the same name.
  yourNotes: { en: 'Note it in your notebook', es: 'Anótalo en tu cuaderno', pt: 'Anote no seu caderno' },
  notesHint: {
    en: 'Private, kept in your notebook. Only you can see it.',
    es: 'Privado, en tu cuaderno. Solo tú puedes verlo.',
    pt: 'Privado, no seu caderno. Só você pode ver.',
  },
  save: { en: 'Save', es: 'Guardar', pt: 'Salvar' },
  saved: { en: 'Saved', es: 'Guardado', pt: 'Salvo' },
  saving: { en: 'Saving', es: 'Guardando', pt: 'Salvando' },
  saveError: { en: 'Not saved. Check your connection.', es: 'No se guardó. Revisa tu conexión.', pt: 'Não foi salvo. Verifique sua conexão.' },
  shortAnswer: { en: 'The short answer', es: 'La respuesta corta', pt: 'A resposta curta' },
  standing: { en: 'Where the evidence stands', es: 'Qué tan sólida es la evidencia', pt: 'O que as evidências mostram' },
  furtherReading: { en: 'Further reading', es: 'Para leer más', pt: 'Para ler mais' },
  related: { en: 'Keep going', es: 'Para seguir leyendo', pt: 'Continue' },
  desk: { en: 'Facilitator desk', es: 'Panel del facilitador', pt: 'Painel do facilitador' },
  wordStudy: { en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' },
  notebook: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  footerNote: {
    en: 'Honest about the evidence. Clear about the invitation. Free to say no.',
    es: 'Honestos con la evidencia. Claros con la invitación. Libres para decir que no.',
    pt: 'Honestos com a evidência. Claros com o convite. Livres para dizer não.',
  },
} satisfies UiCopy;

export type Key = keyof typeof dict;

const NUMBER_WORDS: Record<Lang, string[]> = {
  en: 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four twenty-five twenty-six twenty-seven twenty-eight twenty-nine thirty'.split(' '),
  es: 'cero uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro veinticinco veintiséis veintisiete veintiocho veintinueve treinta'.split(' '),
  pt: 'zero um dois três quatro cinco seis sete oito nove dez onze doze treze catorze quinze dezesseis dezessete dezoito dezenove vinte vinte_e_um vinte_e_dois vinte_e_três vinte_e_quatro vinte_e_cinco vinte_e_seis vinte_e_sete vinte_e_oito vinte_e_nove trinta'.split(' ').map((w) => w.replace(/_/g, ' ')),
};
/** Feminine forms where the noun asks for them (sessions, lessons): "una", "uma", "duas". */
const FEMININE: Partial<Record<Lang, [RegExp, string][]>> = {
  es: [[/(^|veinti)uno$/, '$1una']],
  pt: [[/um$/, 'uma'], [/dois$/, 'duas']],
};

/**
 * A count in words, for copy built from the content ("Nineteen lessons"), so no count is ever typed
 * into a sentence by hand (F56, F59). Digits past thirty. `feminine` for sesiones/lecciones,
 * sessões/lições; `capital` for the start of a sentence.
 */
export function numberWord(n: number, lang: Lang, opts: { feminine?: boolean; capital?: boolean } = {}): string {
  let w = Number.isInteger(n) && n >= 0 && n <= 30 ? NUMBER_WORDS[lang][n] : String(n);
  if (opts.feminine) for (const [re, to] of FEMININE[lang] ?? []) w = w.replace(re, to);
  return opts.capital ? w.charAt(0).toUpperCase() + w.slice(1) : w;
}

/**
 * One honest time for a course session, the same on /course, the outline, the lesson head and the
 * member home (F53, F61, F143): "About 30 min · then a week to try it". `minutes` is the session's
 * own `minutes:` value; the practice line only when the session has a practice.
 */
export function sessionTime(minutes: number, lang: Lang, practice = true): string {
  const about = { en: `About ${minutes} min`, es: `Unos ${minutes} min`, pt: `Cerca de ${minutes} min` }[lang];
  if (!practice) return about;
  return `${about} · ${{ en: 'then a week to try it', es: 'luego una semana para practicarla', pt: 'depois uma semana para praticar' }[lang]}`;
}

/** The study course's language line on a Spanish or Portuguese page: "5 de 19 lecciones…" (F76, F172). */
export function studyCoverage(translated: number, total: number, lang: Lang): string {
  if (lang === 'en') return '';
  return {
    es: `${translated} de ${total} lecciones ya están en español; las demás siguen en inglés por ahora, con el título y la interfaz en español. Las marcamos con EN.`,
    pt: `${translated} de ${total} lições já estão em português; as demais ainda estão em inglês, com o título e a interface em português. Elas estão marcadas com EN.`,
  }[lang];
}

/**
 * The line under the passage reader on a course session. The reader shows the English World
 * English Bible; the guide quotes the passage in the reader's language only when the session is
 * translated, and those quotes are our own working translations (decision P5). An untranslated
 * session makes no claim about the guide (F81, F89).
 */
export function passageNote(lang: Lang, translated: boolean): string | undefined {
  if (lang === 'en') return undefined;
  const base = { es: 'Texto en inglés (World English Bible, dominio público).', pt: 'Texto em inglês (World English Bible, domínio público).' }[lang];
  if (!translated) return base;
  return `${base} ${{ es: 'La guía cita el pasaje en español, en una traducción de trabajo.', pt: 'O guia cita a passagem em português, numa tradução de trabalho.' }[lang]}`;
}
export const t = (key: Key, lang: Lang) => dict[key][lang] || dict[key].en;

/** The five confidence labels, and only five. Defined in About → How the work is done. */
export const CONFIDENCE = {
  consensus: { en: 'Consensus', es: 'Consenso', pt: 'Consenso' },
  'strong majority': { en: 'Strong majority', es: 'Mayoría amplia', pt: 'Maioria ampla' },
  debated: { en: 'Debated', es: 'En debate', pt: 'Em debate' },
  'our read': { en: 'Our read', es: 'Nuestra lectura', pt: 'Nossa leitura' },
  rejected: { en: 'Rejected', es: 'Rechazado', pt: 'Rejeitado' },
} as const satisfies UiCopy;
export type Confidence = keyof typeof CONFIDENCE;
export const isConfidence = (v: string): v is Confidence => v in CONFIDENCE;

/**
 * What a screen reader hears before a confidence label, so "Debated" reads as "Confidence: Debated."
 * and never runs into the claim beside it (critic panel F177). Sighted readers see only the badge.
 */
export const CONF_PREFIX: Record<Lang, string> = { en: 'Confidence: ', es: 'Confianza: ', pt: 'Confiança: ' };
/** The badge's inner HTML: hidden prefix, the label, hidden full stop. For server-rendered HTML strings. */
export const confInnerHtml = (label: string, lang: Lang) => `<span class="sr-only">${CONF_PREFIX[lang]}</span>${label}<span class="sr-only">. </span>`;

/** Singular and plural forms of a counted word. */
export type Plural = Record<Lang, { one: string; other: string }>;
export const QUESTION_WORD: Plural = {
  en: { one: 'question', other: 'questions' },
  es: { one: 'pregunta', other: 'preguntas' },
  pt: { one: 'pergunta', other: 'perguntas' },
};

/** "1 question", "3 questions", with the plural rule of the language. */
export function countLabel(n: number, word: Plural, lang: Lang): string {
  const form = new Intl.PluralRules(lang).select(n) === 'one' ? 'one' : 'other';
  return `${n} ${word[lang][form]}`;
}
