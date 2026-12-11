import type { Lang } from './i18n';
import type { CellState, DeskKind, DeskNeed } from './content-desk';

type L10n = Record<Lang, string>;

/** Interface copy for the content desk (F243), /facilitate/content. */
export const DESK = {
  kicker: { en: 'Admin', es: 'Admin', pt: 'Admin' },
  title: { en: 'Content desk', es: 'Mesa de contenido', pt: 'Mesa de conteúdo' },
  dek: {
    en: 'Every session, lesson, question, practice and Library article, with its translations, its review and the suggestions people sent. Pick what needs you.',
    es: 'Cada sesión, lección, pregunta, práctica y artículo de la Biblioteca, con sus traducciones, su revisión y las sugerencias que la gente envió. Elige lo que te necesita.',
    pt: 'Cada sessão, lição, pergunta, prática e artigo da Biblioteca, com suas traduções, sua revisão e as sugestões que as pessoas enviaram. Escolha o que precisa de você.',
  },
  link: { en: 'Content desk →', es: 'Mesa de contenido →', pt: 'Mesa de conteúdo →' },
  needsHeading: { en: 'What needs you', es: 'Lo que te necesita', pt: 'O que precisa de você' },
  all: { en: 'Everything', es: 'Todo', pt: 'Tudo' },
  kinds: { en: 'Kind of content', es: 'Tipo de contenido', pt: 'Tipo de conteúdo' },
  allKinds: { en: 'All kinds', es: 'Todos los tipos', pt: 'Todos os tipos' },
  item: { en: 'Item', es: 'Elemento', pt: 'Item' },
  review: { en: 'Review', es: 'Revisión', pt: 'Revisão' },
  words: { en: 'Words', es: 'Palabras', pt: 'Palavras' },
  suggestions: { en: 'Suggestions', es: 'Sugerencias', pt: 'Sugestões' },
  unreviewed: { en: 'Not reviewed', es: 'Sin revisar', pt: 'Sem revisão' },
  reviewedBy: { en: 'Reviewed', es: 'Revisado', pt: 'Revisado' },
  showing: { en: 'Showing', es: 'Mostrando', pt: 'Mostrando' },
  of: { en: 'of', es: 'de', pt: 'de' },
  none: {
    en: 'Nothing here needs you right now.',
    es: 'Por ahora, nada aquí te necesita.',
    pt: 'Por enquanto, nada aqui precisa de você.',
  },
  ptNote: {
    en: 'Portuguese is added only where a translator has started, so a page without it isn’t counted as missing.',
    es: 'El portugués se agrega solo donde un traductor ya empezó, así que una página sin él no cuenta como faltante.',
    pt: 'O português só entra onde um tradutor já começou, então uma página sem ele não conta como faltando.',
  },
  datesNote: {
    en: 'Last-changed dates aren’t shown: the live site is built without the edit history. Run git log on the file to see them.',
    es: 'No se muestran las fechas del último cambio: el sitio en vivo se construye sin el historial de cambios. Usa git log en el archivo para verlas.',
    pt: 'As datas da última alteração não aparecem: o site no ar é gerado sem o histórico de edições. Use git log no arquivo para vê-las.',
  },
  howTo: { en: 'How to fix a translation', es: 'Cómo arreglar una traducción', pt: 'Como corrigir uma tradução' },
  howToBody: {
    en: 'Update the .es.md or .pt.md file beside the English, then run npm run i18n:stamp on it. Library articles keep every language in one file.',
    es: 'Actualiza el archivo .es.md o .pt.md junto al inglés y luego ejecuta npm run i18n:stamp sobre él. Los artículos de la Biblioteca guardan todos los idiomas en un solo archivo.',
    pt: 'Atualize o arquivo .es.md ou .pt.md ao lado do inglês e depois rode npm run i18n:stamp nele. Os artigos da Biblioteca guardam todos os idiomas num só arquivo.',
  },
  openSuggestions: { en: 'Open the suggestions', es: 'Abrir las sugerencias', pt: 'Abrir as sugestões' },
} satisfies Record<string, L10n>;

export const DESK_NEED: Record<DeskNeed, { label: L10n; hint: L10n }> = {
  missing: {
    label: { en: 'Spanish missing', es: 'Falta el español', pt: 'Falta o espanhol' },
    hint: { en: 'Every page needs its Spanish twin', es: 'Cada página necesita su versión en español', pt: 'Toda página precisa da versão em espanhol' },
  },
  stale: {
    label: { en: 'Translation behind', es: 'Traducción atrasada', pt: 'Tradução atrasada' },
    hint: { en: 'The English changed, or it was never stamped', es: 'El inglés cambió, o nunca se marcó', pt: 'O inglês mudou, ou nunca foi marcada' },
  },
  unreviewed: {
    label: { en: 'Not reviewed', es: 'Sin revisar', pt: 'Sem revisão' },
    hint: { en: 'No person has signed the review ledger', es: 'Ninguna persona ha firmado el registro de revisión', pt: 'Nenhuma pessoa assinou o registro de revisão' },
  },
  suggested: {
    label: { en: 'Has suggestions', es: 'Tiene sugerencias', pt: 'Tem sugestões' },
    hint: { en: 'Readers flagged something', es: 'Los lectores señalaron algo', pt: 'Leitores apontaram algo' },
  },
};

export const DESK_KIND: Record<DeskKind, L10n> = {
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  question: { en: 'Question', es: 'Pregunta', pt: 'Pergunta' },
  practice: { en: 'Practice', es: 'Práctica', pt: 'Prática' },
  word: { en: 'Word family', es: 'Familia de palabras', pt: 'Família de palavras' },
  follow: { en: 'Following', es: 'Seguir', pt: 'Seguir' },
  leader: { en: 'Leader guide', es: 'Guía para líderes', pt: 'Guia para líderes' },
  guide: { en: 'Group guide', es: 'Guía de grupo', pt: 'Guia de grupo' },
  about: { en: 'About', es: 'Acerca de', pt: 'Sobre' },
  library: { en: 'Library', es: 'Biblioteca', pt: 'Biblioteca' },
};

/** How a language cell reads. English is always the source. */
export const DESK_CELL: Record<CellState | 'source' | 'none', L10n> = {
  source: { en: 'Source', es: 'Original', pt: 'Original' },
  present: { en: 'Current', es: 'Al día', pt: 'Em dia' },
  stale: { en: 'Stale', es: 'Atrasada', pt: 'Atrasada' },
  unstamped: { en: 'Not stamped', es: 'Sin marcar', pt: 'Sem marca' },
  missing: { en: 'Missing', es: 'Falta', pt: 'Falta' },
  none: { en: 'Not started', es: 'Sin empezar', pt: 'Não iniciada' },
};

export const LANG_NAME: Record<Lang, L10n> = {
  en: { en: 'English', es: 'Inglés', pt: 'Inglês' },
  es: { en: 'Spanish', es: 'Español', pt: 'Espanhol' },
  pt: { en: 'Portuguese', es: 'Portugués', pt: 'Português' },
};
