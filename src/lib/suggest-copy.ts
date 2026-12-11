import type { Lang } from './i18n';

/** Interface copy for "Suggest an edit" (F243): the form on content pages and the admin review list. */
export const SUGGEST = {
  open: { en: 'Suggest an edit', es: 'Sugerir una corrección', pt: 'Sugerir uma correção' },
  lead: {
    en: 'Spotted a mistake, a confusing line or a source that doesn’t say what we say it does? Tell us. A person reads every suggestion.',
    es: '¿Viste un error, una frase confusa o una fuente que no dice lo que afirmamos? Avísanos. Una persona lee cada sugerencia.',
    pt: 'Viu um erro, uma frase confusa ou uma fonte que não diz o que afirmamos? Conte para a gente. Uma pessoa lê cada sugestão.',
  },
  signedOut: {
    en: 'Spotted a mistake on this page? Sign in to suggest an edit.',
    es: '¿Viste un error en esta página? Entra a tu cuenta para sugerir una corrección.',
    pt: 'Viu um erro nesta página? Entre na sua conta para sugerir uma correção.',
  },
  signIn: { en: 'Sign in', es: 'Entrar', pt: 'Entrar' },
  wrong: { en: 'What’s wrong?', es: '¿Qué está mal?', pt: 'O que está errado?' },
  wrongHint: {
    en: 'Quote the words if you can, so we can find them.',
    es: 'Si puedes, cita las palabras para que las encontremos.',
    pt: 'Se puder, cite as palavras para que possamos encontrá-las.',
  },
  suggested: { en: 'Suggested wording (optional)', es: 'Redacción sugerida (opcional)', pt: 'Redação sugerida (opcional)' },
  source: { en: 'Source (optional)', es: 'Fuente (opcional)', pt: 'Fonte (opcional)' },
  sourceHint: {
    en: 'A book and page, or a link, if your suggestion rests on one.',
    es: 'Un libro y página, o un enlace, si tu sugerencia se apoya en uno.',
    pt: 'Um livro e página, ou um link, se sua sugestão se apoia em um.',
  },
  privacy: {
    en: 'Only Encounter’s admins see this, with your name. It isn’t published or emailed anywhere.',
    es: 'Solo los administradores de Encounter lo ven, con tu nombre. No se publica ni se envía por correo.',
    pt: 'Só os administradores do Encounter veem isto, com seu nome. Não é publicado nem enviado por e-mail.',
  },
  send: { en: 'Send suggestion', es: 'Enviar sugerencia', pt: 'Enviar sugestão' },
  sending: { en: 'Sending…', es: 'Enviando…', pt: 'Enviando…' },
  thanks: {
    en: 'Thank you. Your suggestion is in, and a person will read it. If it’s right, the page changes in a later update.',
    es: 'Gracias. Recibimos tu sugerencia y una persona la va a leer. Si es correcta, la página cambiará en una próxima actualización.',
    pt: 'Obrigado. Recebemos sua sugestão e uma pessoa vai ler. Se estiver certa, a página muda numa próxima atualização.',
  },
  another: { en: 'Suggest something else', es: 'Sugerir otra cosa', pt: 'Sugerir outra coisa' },

  // Errors (from the server action)
  errSignin: { en: 'Sign in first.', es: 'Primero entra a tu cuenta.', pt: 'Entre na sua conta primeiro.' },
  errWrong: { en: 'Say in a few words what’s wrong.', es: 'Di en pocas palabras qué está mal.', pt: 'Diga em poucas palavras o que está errado.' },
  errLong: { en: 'That’s longer than we can take. Please shorten it.', es: 'Es más largo de lo que podemos recibir. Acórtalo, por favor.', pt: 'É mais longo do que podemos receber. Encurte, por favor.' },
  errPage: { en: 'This page can’t take suggestions.', es: 'Esta página no acepta sugerencias.', pt: 'Esta página não aceita sugestões.' },
  errBusy: {
    en: 'Thanks, we have your earlier suggestions. Please give us a few minutes before sending more.',
    es: 'Gracias, ya tenemos tus sugerencias anteriores. Danos unos minutos antes de enviar más.',
    pt: 'Obrigado, já temos suas sugestões anteriores. Espere alguns minutos antes de enviar mais.',
  },

  // Admin review list
  title: { en: 'Suggested edits', es: 'Correcciones sugeridas', pt: 'Correções sugeridas' },
  dek: {
    en: 'What members flagged on content pages. Accepting marks a suggestion; it doesn’t change the page. Make the change in a pull request (English and Spanish together), then mark it here.',
    es: 'Lo que los miembros señalaron en las páginas de contenido. Aceptar solo marca la sugerencia; no cambia la página. Haz el cambio en un pull request (inglés y español juntos) y luego márcalo aquí.',
    pt: 'O que os membros apontaram nas páginas de conteúdo. Aceitar só marca a sugestão; não muda a página. Faça a mudança num pull request (inglês e espanhol juntos) e depois marque aqui.',
  },
  deskLink: { en: 'Suggested edits →', es: 'Correcciones sugeridas →', pt: 'Correções sugeridas →' },
  deskKicker: { en: 'Content', es: 'Contenido', pt: 'Conteúdo' },
  all: { en: 'All', es: 'Todas', pt: 'Todas' },
  none: { en: 'Nothing here yet.', es: 'Todavía no hay nada.', pt: 'Ainda não há nada.' },
  from: { en: 'From', es: 'De', pt: 'De' },
  onPage: { en: 'On', es: 'En', pt: 'Em' },
  saysWrong: { en: 'What’s wrong', es: 'Qué está mal', pt: 'O que está errado' },
  saysSuggested: { en: 'Suggested wording', es: 'Redacción sugerida', pt: 'Redação sugerida' },
  saysSource: { en: 'Source', es: 'Fuente', pt: 'Fonte' },
  note: { en: 'Note (only admins see it)', es: 'Nota (solo la ven los administradores)', pt: 'Nota (só os administradores veem)' },
  accept: { en: 'Accept', es: 'Aceptar', pt: 'Aceitar' },
  decline: { en: 'Decline', es: 'Rechazar', pt: 'Recusar' },
  reopen: { en: 'Reopen', es: 'Reabrir', pt: 'Reabrir' },
  saveNote: { en: 'Save note', es: 'Guardar nota', pt: 'Salvar nota' },
  reviewedBy: { en: 'Marked by', es: 'Marcada por', pt: 'Marcada por' },
  deleted: { en: 'deleted account', es: 'cuenta eliminada', pt: 'conta excluída' },
} satisfies Record<string, Record<Lang, string>>;

export const SUGGEST_STATUS = {
  new: { en: 'new', es: 'nueva', pt: 'nova' },
  accepted: { en: 'accepted', es: 'aceptada', pt: 'aceita' },
  declined: { en: 'declined', es: 'rechazada', pt: 'recusada' },
} satisfies Record<string, Record<Lang, string>>;

export const SUGGEST_KIND = {
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  question: { en: 'Hard Question', es: 'Pregunta difícil', pt: 'Pergunta difícil' },
  practice: { en: 'Practice', es: 'Práctica', pt: 'Prática' },
  word: { en: 'Word family', es: 'Familia de palabras', pt: 'Família de palavras' },
  library: { en: 'Library', es: 'Biblioteca', pt: 'Biblioteca' },
} satisfies Record<string, Record<Lang, string>>;
