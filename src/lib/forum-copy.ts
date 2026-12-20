import { pick, type Lang, type UiCopy } from './i18n';
import type { ForumError, ReportReason } from './forum';

/** The words of a group's forum. Pure, so pages, client forms and tests share them. */
export const FORUM = {
  forum: { en: 'Group forum', es: 'Foro del grupo', pt: 'Fórum do grupo' },
  dek: {
    en: 'A place to keep talking between meetings. Ask what you didn’t get to ask, or say what stayed with you.',
    es: 'Un lugar para seguir platicando entre reuniones. Pregunta lo que no alcanzaste a preguntar, o cuenta qué se te quedó.',
    pt: 'Um lugar para continuar a conversa entre os encontros. Pergunte o que não deu tempo de perguntar, ou conte o que ficou com você.',
  },
  start: { en: 'Start a conversation', es: 'Empezar una conversación', pt: 'Começar uma conversa' },
  conversations: { en: 'Conversations', es: 'Conversaciones', pt: 'Conversas' },
  open: { en: 'Open the forum', es: 'Abrir el foro', pt: 'Abrir o fórum' },
  openHint: {
    en: 'Where your group keeps talking between meetings. Only this group and Encounter’s admins can read it.',
    es: 'Donde tu grupo sigue platicando entre reuniones. Solo lo leen este grupo y los administradores de Encounter.',
    pt: 'Onde seu grupo continua a conversa entre os encontros. Só este grupo e os administradores do Encounter leem.',
  },
  // Who reads it
  whoTitle: { en: 'Who can read this', es: 'Quién puede leer esto', pt: 'Quem pode ler isto' },
  who: {
    en: 'This isn’t private with one person. Everyone in this group, its leaders and Encounter’s admins can read what you post, with your name. So can people who join later.',
    es: 'Esto no es una conversación privada con una sola persona. Todos en este grupo, quienes lo dirigen y los administradores de Encounter pueden leer lo que publicas, con tu nombre. También quienes se unan después.',
    pt: 'Esta não é uma conversa particular com uma só pessoa. Todos neste grupo, quem o conduz e os administradores do Encounter podem ler o que você publica, com seu nome. Quem entrar depois também.',
  },
  openGroup: {
    en: 'This group is open right now: people can join it without being given a code.',
    es: 'Este grupo está abierto ahora: la gente puede unirse sin que le den un código.',
    pt: 'Este grupo está aberto agora: as pessoas podem entrar sem receber um código.',
  },
  others: {
    en: 'Tell your own story, and leave other people’s stories to them.',
    es: 'Cuenta tu propia historia, y deja que cada quien cuente la suya.',
    pt: 'Conte a sua própria história, e deixe que cada pessoa conte a dela.',
  },
  painful: {
    en: 'Something painful, or about someone’s safety?',
    es: '¿Algo doloroso, o sobre la seguridad de alguien?',
    pt: 'Algo doloroso, ou sobre a segurança de alguém?',
  },
  talk: { en: 'Write to Irwin privately', es: 'Escríbele a Irwin en privado', pt: 'Escreva para o Irwin em particular' },
  adults: {
    en: 'Encounter groups and their forums are for adults. If someone under 18 comes, the hosting church’s policy for young people applies here too.',
    es: 'Los grupos de Encounter y sus foros son para adultos. Si viene alguien menor de 18 años, aquí también se aplica la política de la iglesia anfitriona para jóvenes.',
    pt: 'Os grupos do Encounter e seus fóruns são para adultos. Se vier alguém com menos de 18 anos, a política da igreja anfitriã para jovens vale aqui também.',
  },
  // The list
  emptyTitle: { en: 'Nobody has said anything yet.', es: 'Todavía nadie ha dicho nada.', pt: 'Ninguém disse nada ainda.' },
  emptyBody: {
    en: 'Someone has to go first, and it doesn’t have to be profound. Pick a start, or write your own.',
    es: 'Alguien tiene que empezar, y no hace falta decir algo profundo. Elige un comienzo, o escribe el tuyo.',
    pt: 'Alguém precisa começar, e não precisa ser nada profundo. Escolha um começo, ou escreva o seu.',
  },
  emptyArchived: { en: 'This group is closed, and nobody wrote here.', es: 'Este grupo está cerrado, y nadie escribió aquí.', pt: 'Este grupo está encerrado, e ninguém escreveu aqui.' },
  s1: { en: 'Something that surprised me', es: 'Algo que me sorprendió', pt: 'Algo que me surpreendeu' },
  s2: { en: 'A question I’m still carrying', es: 'Una pregunta que sigo cargando', pt: 'Uma pergunta que ainda carrego' },
  s3: { en: 'How this week went', es: 'Cómo me fue esta semana', pt: 'Como foi a minha semana' },
  new: { en: 'New', es: 'Nuevo', pt: 'Novo' },
  nNew: { en: '{n} new', es: '{n} sin leer', pt: '{n} não lidas' },
  oneNew: { en: '1 new', es: '1 sin leer', pt: '1 não lida' },
  noReplies: { en: 'No replies yet', es: 'Sin respuestas todavía', pt: 'Sem respostas ainda' },
  reply1: { en: '1 reply', es: '1 respuesta', pt: '1 resposta' },
  replyN: { en: '{n} replies', es: '{n} respuestas', pt: '{n} respostas' },
  startedBy: { en: 'Started by {name}', es: 'La empezó {name}', pt: 'Começada por {name}' },
  lastBy: { en: 'Last: {name}, {when}', es: 'Última: {name}, {when}', pt: 'Última: {name}, {when}' },
  newer: { en: 'Newer conversations', es: 'Conversaciones más recientes', pt: 'Conversas mais recentes' },
  older: { en: 'Older conversations', es: 'Conversaciones anteriores', pt: 'Conversas anteriores' },
  archived: {
    en: 'This group is closed. You can still read the forum and delete what you wrote, but nobody can add to it.',
    es: 'Este grupo está cerrado. Todavía puedes leer el foro y borrar lo que escribiste, pero ya nadie puede agregar nada.',
    pt: 'Este grupo está encerrado. Você ainda pode ler o fórum e apagar o que escreveu, mas ninguém pode acrescentar nada.',
  },
  // Writing
  newTitle: { en: 'Start a conversation', es: 'Empieza una conversación', pt: 'Comece uma conversa' },
  fTitle: { en: 'What’s it about?', es: '¿De qué se trata?', pt: 'Sobre o que é?' },
  fTitleEg: { en: 'A short title', es: 'Un título corto', pt: 'Um título curto' },
  fLesson: { en: 'About a session or lesson? (optional)', es: '¿Sobre una sesión o lección? (opcional)', pt: 'Sobre uma sessão ou lição? (opcional)' },
  noLesson: { en: 'Not about one in particular', es: 'Ninguna en particular', pt: 'Nenhuma em particular' },
  fBody: { en: 'What you want to say', es: 'Lo que quieres decir', pt: 'O que você quer dizer' },
  plain: { en: 'Plain text. Web addresses become links.', es: 'Texto sencillo. Las direcciones web se vuelven enlaces.', pt: 'Texto simples. Endereços da web viram links.' },
  post: { en: 'Post to the group', es: 'Publicar en el grupo', pt: 'Publicar no grupo' },
  posting: { en: 'Posting…', es: 'Publicando…', pt: 'Publicando…' },
  // A conversation
  yourReply: { en: 'Your reply', es: 'Tu respuesta', pt: 'Sua resposta' },
  reply: { en: 'Reply to the group', es: 'Responder al grupo', pt: 'Responder ao grupo' },
  replied: { en: 'Your reply is up.', es: 'Tu respuesta ya está publicada.', pt: 'Sua resposta foi publicada.' },
  replies: { en: 'Replies', es: 'Respuestas', pt: 'Respostas' },
  about: { en: 'About', es: 'Sobre', pt: 'Sobre' },
  you: { en: 'You', es: 'Tú', pt: 'Você' },
  leader: { en: 'Leader', es: 'Dirige', pt: 'Conduz' },
  coleader: { en: 'Co-leader', es: 'Colíder', pt: 'Colíder' },
  admin: { en: 'Encounter admin', es: 'Administrador de Encounter', pt: 'Administrador do Encounter' },
  edited: { en: 'edited', es: 'editado', pt: 'editado' },
  deletedTitle: { en: 'A conversation whose first post was deleted', es: 'Una conversación cuya primera publicación se borró', pt: 'Uma conversa cuja primeira publicação foi apagada' },
  deleted: { en: 'The person who wrote this deleted it.', es: 'Quien escribió esto lo borró.', pt: 'Quem escreveu isto apagou.' },
  hiddenTitle: { en: 'A hidden conversation', es: 'Una conversación oculta', pt: 'Uma conversa oculta' },
  hidden: { en: 'An Encounter admin hid this post.', es: 'Un administrador de Encounter ocultó esta publicación.', pt: 'Um administrador do Encounter ocultou esta publicação.' },
  hiddenAdmin: { en: 'Hidden from the group. Only admins see these words.', es: 'Oculta para el grupo. Solo los administradores ven estas palabras.', pt: 'Oculta para o grupo. Só os administradores veem estas palavras.' },
  full: { en: 'This conversation is full. Start a new one to keep going.', es: 'Esta conversación está llena. Empieza otra para continuar.', pt: 'Esta conversa está cheia. Comece outra para continuar.' },
  newTab: { en: '(opens in a new tab)', es: '(se abre en otra pestaña)', pt: '(abre em outra aba)' },
  // Your own posts
  edit: { en: 'Edit', es: 'Editar', pt: 'Editar' },
  save: { en: 'Save changes', es: 'Guardar cambios', pt: 'Salvar alterações' },
  cancel: { en: 'Cancel', es: 'Cancelar', pt: 'Cancelar' },
  delete: { en: 'Delete', es: 'Borrar', pt: 'Apagar' },
  deleteQ: { en: 'Delete this for good?', es: '¿Borrar esto para siempre?', pt: 'Apagar isto para sempre?' },
  deleteYes: { en: 'Yes, delete it', es: 'Sí, borrar', pt: 'Sim, apagar' },
  by: { en: 'by {name}, {when}', es: 'de {name}, {when}', pt: 'de {name}, {when}' },
  // Reporting
  report: { en: 'Report', es: 'Reportar', pt: 'Denunciar' },
  reportTitle: { en: 'Tell Encounter’s admins about this post', es: 'Avisa a los administradores de Encounter sobre esta publicación', pt: 'Avise os administradores do Encounter sobre esta publicação' },
  reportHint: {
    en: 'An admin reads every report. Your group and its leaders aren’t told, and neither is the person who wrote it.',
    es: 'Un administrador lee cada reporte. No se le avisa a tu grupo, ni a quienes lo dirigen, ni a quien lo escribió.',
    pt: 'Um administrador lê cada denúncia. Nem seu grupo, nem quem o conduz, nem quem escreveu ficam sabendo.',
  },
  reportWhy: { en: 'What’s wrong?', es: '¿Qué pasa?', pt: 'O que há de errado?' },
  reportNote: { en: 'Anything the admins should know? (optional)', es: '¿Algo que los administradores deban saber? (opcional)', pt: 'Algo que os administradores devam saber? (opcional)' },
  reportDanger: {
    en: 'If anyone is in danger now, call your local emergency number first. Don’t wait for us.',
    es: 'Si alguien está en peligro ahora, llama primero a tu número local de emergencias. No nos esperes.',
    pt: 'Se alguém está em perigo agora, ligue primeiro para o número de emergência local. Não espere por nós.',
  },
  reportSend: { en: 'Send report', es: 'Enviar reporte', pt: 'Enviar denúncia' },
  reportDone: { en: 'Thank you. An admin will look at it.', es: 'Gracias. Un administrador lo va a revisar.', pt: 'Obrigado. Um administrador vai olhar.' },
  reported: { en: 'You reported this', es: 'Ya lo reportaste', pt: 'Você denunciou isto' },
  // Admins
  hide: { en: 'Hide', es: 'Ocultar', pt: 'Ocultar' },
  restore: { en: 'Show again', es: 'Volver a mostrar', pt: 'Mostrar de novo' },
  why: { en: 'Why? (only admins see this)', es: '¿Por qué? (solo lo ven los administradores)', pt: 'Por quê? (só os administradores veem)' },
  hideYes: { en: 'Hide this post', es: 'Ocultar esta publicación', pt: 'Ocultar esta publicação' },
  restoreYes: { en: 'Show this post again', es: 'Volver a mostrar esta publicación', pt: 'Mostrar esta publicação de novo' },
  // The queue
  qKicker: { en: 'Group forums', es: 'Foros de los grupos', pt: 'Fóruns dos grupos' },
  qTitle: { en: 'Reported posts', es: 'Publicaciones reportadas', pt: 'Publicações denunciadas' },
  qDek: {
    en: 'Posts someone in a group asked an admin to look at. Only admins see this page. If a report is about harm, follow the safeguarding steps first.',
    es: 'Publicaciones que alguien de un grupo pidió que revisara un administrador. Solo los administradores ven esta página. Si un reporte es sobre un daño, primero sigue los pasos de protección.',
    pt: 'Publicações que alguém de um grupo pediu que um administrador olhasse. Só os administradores veem esta página. Se uma denúncia é sobre um dano, siga primeiro os passos de proteção.',
  },
  qOpen: { en: 'Waiting', es: 'En espera', pt: 'Aguardando' },
  qHandled: { en: 'Handled', es: 'Atendidas', pt: 'Resolvidas' },
  qNoneOpen: { en: 'Nothing is waiting. Reports will show up here.', es: 'No hay nada en espera. Los reportes aparecerán aquí.', pt: 'Nada aguardando. As denúncias aparecem aqui.' },
  qNoneHandled: { en: 'No handled reports yet.', es: 'Todavía no hay reportes atendidos.', pt: 'Nenhuma denúncia resolvida ainda.' },
  qPostGone: { en: 'The person who wrote this post has deleted it. The report stays so you can still follow up.', es: 'Quien escribió esta publicación la borró. El reporte se queda para que puedas darle seguimiento.', pt: 'Quem escreveu esta publicação a apagou. A denúncia fica para que você possa acompanhar.' },
  qEditedSince: { en: 'Edited after it was reported', es: 'Editada después del reporte', pt: 'Editada depois da denúncia' },
  qIsHidden: { en: 'Hidden', es: 'Oculta', pt: 'Oculta' },
  qReportedBy: { en: 'Reported by', es: 'La reportó', pt: 'Denunciada por' },
  qContext: { en: 'What’s around it', es: 'Lo que hay alrededor', pt: 'O que há em volta' },
  qHandledBy: { en: 'Handled by {name}, {when}', es: 'Atendida por {name}, {when}', pt: 'Resolvida por {name}, {when}' },
  qOpenThread: { en: 'Open the conversation', es: 'Abrir la conversación', pt: 'Abrir a conversa' },
  qHandle: { en: 'Mark handled', es: 'Marcar como atendida', pt: 'Marcar como resolvida' },
  qHistory: { en: 'History', es: 'Historial', pt: 'Histórico' },
  qDidHide: { en: '{name} hid it, {when}', es: '{name} la ocultó, {when}', pt: '{name} ocultou, {when}' },
  qDidRestore: { en: '{name} showed it again, {when}', es: '{name} la volvió a mostrar, {when}', pt: '{name} mostrou de novo, {when}' },
  qSteps: { en: 'The safeguarding steps', es: 'Los pasos de protección', pt: 'Os passos de proteção' },
  someone: { en: 'An admin', es: 'Un administrador', pt: 'Um administrador' },
  // Leaving
  leaveKicker: { en: 'Leave a group', es: 'Salir de un grupo', pt: 'Sair de um grupo' },
  leaveTitle: { en: 'Leave {group}?', es: '¿Salir de {group}?', pt: 'Sair de {group}?' },
  leave1: {
    en: 'You lose access to the group and its forum right away. The leaders aren’t told why.',
    es: 'Pierdes el acceso al grupo y a su foro de inmediato. A quienes lo dirigen no se les dice por qué.',
    pt: 'Você perde o acesso ao grupo e ao fórum na hora. Quem conduz não fica sabendo o motivo.',
  },
  leave2: { en: 'Your attendance in this group is deleted.', es: 'Se borra tu asistencia en este grupo.', pt: 'Sua presença neste grupo é apagada.' },
  leave3: {
    en: 'Your notes, notebook and progress stay yours.',
    es: 'Tus notas, tu cuaderno y tu avance siguen siendo tuyos.',
    pt: 'Suas notas, seu caderno e seu progresso continuam seus.',
  },
  leaveCode: { en: 'To come back, you need the group’s code.', es: 'Para volver necesitas el código del grupo.', pt: 'Para voltar, você precisa do código do grupo.' },
  leavePosts1: { en: 'You have 1 post in the forum', es: 'Tienes 1 publicación en el foro', pt: 'Você tem 1 publicação no fórum' },
  leavePostsN: { en: 'You have {n} posts in the forum', es: 'Tienes {n} publicaciones en el foro', pt: 'Você tem {n} publicações no fórum' },
  keepPosts: { en: 'Leave them there', es: 'Dejarlas ahí', pt: 'Deixar lá' },
  keepHint: {
    en: 'The group keeps seeing them, with your name. You can still delete them later from your page.',
    es: 'El grupo las sigue viendo, con tu nombre. Puedes borrarlas después desde tu página.',
    pt: 'O grupo continua vendo, com seu nome. Você pode apagá-las depois pela sua página.',
  },
  dropPosts: { en: 'Delete them as I leave', es: 'Borrarlas al salir', pt: 'Apagar ao sair' },
  dropHint: { en: 'They’re gone for good. Replies from other people stay.', es: 'Se borran para siempre. Las respuestas de otras personas se quedan.', pt: 'São apagadas para sempre. As respostas de outras pessoas ficam.' },
  leaveYes: { en: 'Leave the group', es: 'Salir del grupo', pt: 'Sair do grupo' },
  leaveNo: { en: 'Stay', es: 'Quedarme', pt: 'Ficar' },
  left: { en: 'You’ve left the group.', es: 'Saliste del grupo.', pt: 'Você saiu do grupo.' },
  // Your posts
  mine: { en: 'Your forum posts', es: 'Tus publicaciones en foros', pt: 'Suas publicações em fóruns' },
  mineDek: {
    en: 'Everything you’ve posted in a group’s forum, including groups you’ve left. Deleting one here deletes it for everyone.',
    es: 'Todo lo que has publicado en el foro de un grupo, también en grupos de los que saliste. Si borras algo aquí, se borra para todos.',
    pt: 'Tudo o que você publicou no fórum de um grupo, também nos grupos de que saiu. O que você apagar aqui some para todos.',
  },
  mineNone: { en: 'You haven’t posted in a forum.', es: 'No has publicado en ningún foro.', pt: 'Você não publicou em nenhum fórum.' },
  mineLeft: { en: 'In groups you’ve left', es: 'En grupos de los que saliste', pt: 'Em grupos de que você saiu' },
  mineLeftHint: {
    en: 'You can’t open these forums any more, but these words are still there with your name.',
    es: 'Ya no puedes abrir estos foros, pero estas palabras siguen ahí con tu nombre.',
    pt: 'Você não pode mais abrir estes fóruns, mas estas palavras continuam lá com seu nome.',
  },
  mineDeleteAll: { en: 'Delete all of these', es: 'Borrar todas', pt: 'Apagar todas' },
  mineDeleteAllQ: { en: 'Delete all of these for good?', es: '¿Borrar todas para siempre?', pt: 'Apagar todas para sempre?' },
  mineOpen: { en: 'See it in the conversation', es: 'Verla en la conversación', pt: 'Ver na conversa' },
  mineHidden: { en: 'An admin hid this from the group', es: 'Un administrador la ocultó del grupo', pt: 'Um administrador ocultou do grupo' },
  yourPage: { en: 'Your page', es: 'Tu página', pt: 'Sua página' },
} satisfies UiCopy;

export const REASONS: Record<ReportReason, Record<Lang, string>> = {
  harm: { en: 'Someone may be in danger or being hurt', es: 'Alguien puede estar en peligro o sufriendo un daño', pt: 'Alguém pode estar em perigo ou sendo machucado' },
  unkind: { en: 'It’s cruel, threatening or harassing', es: 'Es cruel, amenaza o acosa', pt: 'É cruel, ameaça ou assedia' },
  private: { en: 'It shares someone’s private life', es: 'Cuenta la vida privada de alguien', pt: 'Expõe a vida particular de alguém' },
  spam: { en: 'It’s selling something or spam', es: 'Vende algo o es spam', pt: 'Está vendendo algo ou é spam' },
  other: { en: 'Something else', es: 'Otra cosa', pt: 'Outra coisa' },
};

export const ERRORS: Record<ForumError | 'signin' | 'busy' | 'offline', Record<Lang, string>> = {
  gone: { en: 'That isn’t here any more. Go back to the forum and try again.', es: 'Eso ya no está aquí. Vuelve al foro e inténtalo de nuevo.', pt: 'Isso não está mais aqui. Volte ao fórum e tente de novo.' },
  archived: { en: 'This group is closed, so nothing new can be posted.', es: 'Este grupo está cerrado, así que ya no se puede publicar.', pt: 'Este grupo está encerrado, então não dá mais para publicar.' },
  title: { en: 'Give it a short title.', es: 'Ponle un título corto.', pt: 'Dê um título curto.' },
  body: { en: 'Write something first.', es: 'Primero escribe algo.', pt: 'Escreva algo primeiro.' },
  long: { en: 'That’s too long. Shorten it a little, or split it in two.', es: 'Es demasiado largo. Acórtalo un poco o divídelo en dos.', pt: 'Está longo demais. Encurte um pouco ou divida em dois.' },
  lesson: { en: 'Pick a session or lesson from this group’s course.', es: 'Elige una sesión o lección del curso de este grupo.', pt: 'Escolha uma sessão ou lição do curso deste grupo.' },
  full: FORUM.full,
  own: { en: 'This is your own post. You can edit or delete it.', es: 'Esta publicación es tuya. Puedes editarla o borrarla.', pt: 'Esta publicação é sua. Você pode editar ou apagar.' },
  hidden: { en: 'An admin has hidden this post.', es: 'Un administrador ocultó esta publicación.', pt: 'Um administrador ocultou esta publicação.' },
  reason: { en: 'Say why first.', es: 'Primero di por qué.', pt: 'Diga o motivo primeiro.' },
  already: { en: 'You’ve already reported this post. An admin will look at it.', es: 'Ya reportaste esta publicación. Un administrador la va a revisar.', pt: 'Você já denunciou esta publicação. Um administrador vai olhar.' },
  signin: { en: 'Sign in first.', es: 'Primero entra a tu cuenta.', pt: 'Entre na sua conta primeiro.' },
  busy: { en: 'You’ve posted a lot in the last hour. Take a break and try again later.', es: 'Has publicado mucho en la última hora. Descansa un poco e inténtalo más tarde.', pt: 'Você publicou muito na última hora. Faça uma pausa e tente mais tarde.' },
  offline: { en: 'That didn’t go through. Your words are still here: check your connection and try again.', es: 'No se envió. Tus palabras siguen aquí: revisa tu conexión e inténtalo de nuevo.', pt: 'Não foi enviado. Suas palavras continuam aqui: verifique sua conexão e tente de novo.' },
};

export const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
export const newLabel = (n: number, lang: Lang) => (n === 1 ? pick(FORUM.oneNew, lang) : fill(pick(FORUM.nNew, lang), { n }));
export const replyLabel = (n: number, lang: Lang) => (n === 0 ? pick(FORUM.noReplies, lang) : n === 1 ? pick(FORUM.reply1, lang) : fill(pick(FORUM.replyN, lang), { n }));

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
/** "2 hours ago" for the last week, then the date. The reader's clock zone isn't known on the server, so no clock times. */
export function ago(at: Date | string, lang: Lang, now = new Date()): string {
  const d = new Date(at);
  const s = Math.max(0, Math.round((now.getTime() - d.getTime()) / 1000));
  const rel = new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: 'auto' });
  if (s < 60) return { en: 'just now', es: 'ahora mismo', pt: 'agora mesmo' }[lang];
  if (s < 3600) return rel.format(-Math.floor(s / 60), 'minute');
  if (s < 86_400) return rel.format(-Math.floor(s / 3600), 'hour');
  if (s < 7 * 86_400) return rel.format(-Math.floor(s / 86_400), 'day');
  return d.toLocaleDateString(LOCALE[lang], { month: 'short', day: 'numeric', ...(d.getUTCFullYear() === now.getUTCFullYear() ? {} : { year: 'numeric' }), timeZone: 'UTC' });
}
