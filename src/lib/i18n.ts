export const LANGS = ['en', 'es', 'pt'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = 'enc_lang';
export const isLang = (v: unknown): v is Lang => typeof v === 'string' && (LANGS as readonly string[]).includes(v);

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
  yours: { en: 'Yours', es: 'Lo tuyo', pt: 'Seu espaço' },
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
  standing: { en: 'Where the evidence stands', es: 'Dónde está la evidencia', pt: 'Onde está a evidência' },
  furtherReading: { en: 'Further reading', es: 'Para leer más', pt: 'Para ler mais' },
  related: { en: 'Keep going', es: 'Sigue', pt: 'Continue' },
  desk: { en: 'Facilitator desk', es: 'Mesa de facilitadores', pt: 'Mesa dos facilitadores' },
  wordStudy: { en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' },
  notebook: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  footerNote: {
    en: 'Honest about the evidence. Clear about the invitation. Free to say no.',
    es: 'Honestos con la evidencia. Claros con la invitación. Libres para decir que no.',
    pt: 'Honestos com a evidência. Claros com o convite. Livres para dizer não.',
  },
} satisfies Record<string, Record<Lang, string>>;

export type Key = keyof typeof dict;
export const t = (key: Key, lang: Lang) => dict[key][lang] || dict[key].en;

/** The five confidence labels, and only five. Defined in About → How the work is done. */
export const CONFIDENCE = {
  consensus: { en: 'Consensus', es: 'Consenso', pt: 'Consenso' },
  'strong majority': { en: 'Strong majority', es: 'Mayoría amplia', pt: 'Maioria ampla' },
  debated: { en: 'Debated', es: 'En debate', pt: 'Em debate' },
  'our read': { en: 'Our read', es: 'Nuestra lectura', pt: 'Nossa leitura' },
  rejected: { en: 'Rejected', es: 'Rechazado', pt: 'Rejeitado' },
} as const;
export type Confidence = keyof typeof CONFIDENCE;
export const isConfidence = (v: string): v is Confidence => v in CONFIDENCE;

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
