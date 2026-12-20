import type { UiCopy } from './i18n';
import type { UndoProblem } from './connector/undo';

/** Interface copy for connecting Claude: the consent page and /facilitate/claude. Admins only see these. */
export const CLAUDE = {
  continue: { en: 'Continue to Encounter', es: 'Continuar a Encounter', pt: 'Continuar para o Encounter' },

  // The consent page
  connectTitle: { en: 'Connect Claude?', es: '¿Conectar Claude?', pt: 'Conectar o Claude?' },
  connectIntro: {
    en: 'Claude will be able to help you run Encounter from a chat, on your phone or the web. It acts as you, so connect only your own Claude account.',
    es: 'Claude podrá ayudarte a llevar Encounter desde un chat, en tu teléfono o en la web. Actúa en tu nombre, así que conecta solo tu propia cuenta de Claude.',
    pt: 'O Claude vai poder ajudar você a cuidar do Encounter por um chat, no celular ou na web. Ele age em seu nome, então conecte só a sua própria conta do Claude.',
  },
  signedInAs: { en: 'Signed in as', es: 'Entraste como', pt: 'Você entrou como' },
  seeT: { en: 'See what your admin pages show', es: 'Ver lo que muestran tus páginas de administración', pt: 'Ver o que suas páginas de administração mostram' },
  see: {
    en: 'Every page, every group and its attendance, who has finished what, suggested edits, and your own notes.',
    es: 'Todas las páginas, todos los grupos y su asistencia, quién terminó qué, las correcciones sugeridas y tus propias notas.',
    pt: 'Todas as páginas, todos os grupos e a presença, quem terminou o quê, as correções sugeridas e suas próprias notas.',
  },
  changeT: { en: 'Make changes for you', es: 'Hacer cambios por ti', pt: 'Fazer mudanças por você' },
  change: {
    en: 'To groups, attendance, suggested edits, the status of Talk messages, and your own progress, practice days, notes and notebook. It can’t publish or edit a page.',
    es: 'En grupos, asistencia, correcciones sugeridas, el estado de los mensajes de Habla con alguien, y tu propio avance, días de práctica, notas y cuaderno. No puede publicar ni editar una página.',
    pt: 'Em grupos, presença, correções sugeridas, no status das mensagens do Fale com alguém, e no seu próprio progresso, dias de prática, notas e caderno. Não pode publicar nem editar uma página.',
  },
  undoT: { en: 'Let you undo it', es: 'Dejarte deshacerlos', pt: 'Deixar você desfazer' },
  undoBody: {
    en: 'Each change is listed on your Claude page for 30 days, with a button that puts it back.',
    es: 'Cada cambio aparece en tu página de Claude durante 30 días, con un botón que lo revierte.',
    pt: 'Cada mudança aparece na sua página do Claude por 30 dias, com um botão que a desfaz.',
  },
  neverT: { en: 'Never see what’s private', es: 'Nunca ver lo que es privado', pt: 'Nunca ver o que é particular' },
  never: {
    en: 'Anyone else’s notes or notebook, their answer about following Jesus, or what they wrote through Talk.',
    es: 'Las notas o el cuaderno de otra persona, su respuesta sobre seguir a Jesús, o lo que escribió en Habla con alguien.',
    pt: 'As notas ou o caderno de outra pessoa, a resposta dela sobre seguir Jesus, ou o que ela escreveu no Fale com alguém.',
  },
  allow: { en: 'Connect Claude', es: 'Conectar Claude', pt: 'Conectar o Claude' },
  deny: { en: 'Not now', es: 'Ahora no', pt: 'Agora não' },
  backTo: { en: 'You’ll go back to', es: 'Volverás a', pt: 'Você vai voltar para' },
  anthropic: {
    en: 'What Claude looks up is sent to Anthropic, the company that makes it, as part of your chat. That can include learners’ names, emails, progress and last activity, and the topic and date of Talk messages. If someone’s topic is that they want to follow Jesus, Claude sees only “other.”',
    es: 'Lo que Claude consulta se envía a Anthropic, la empresa que lo hace, como parte de tu chat. Eso puede incluir nombres, correos, avance y última actividad de las personas, y el tema y la fecha de los mensajes de Habla con alguien. Si el tema de alguien es que quiere seguir a Jesús, Claude solo ve «otro».',
    pt: 'O que o Claude consulta é enviado à Anthropic, a empresa que o faz, como parte do seu chat. Isso pode incluir nomes, e-mails, progresso e última atividade das pessoas, e o tema e a data das mensagens do Fale com alguém. Se o tema de alguém é que quer seguir Jesus, o Claude vê apenas “outro”.',
  },

  // When it can't connect
  stopTitle: { en: 'That didn’t connect.', es: 'No se conectó.', pt: 'Não conectou.' },
  nothingShared: { en: 'Nothing was shared.', es: 'No se compartió nada.', pt: 'Nada foi compartilhado.' },
  expired: {
    en: 'This request ran out of time. Go back to Claude and choose Connect again.',
    es: 'Esta solicitud se venció. Vuelve a Claude y elige Conectar otra vez.',
    pt: 'Este pedido expirou. Volte ao Claude e escolha Conectar de novo.',
  },
  unknownApp: {
    en: 'Encounter doesn’t recognize this app. In Claude, remove the connector and add it again.',
    es: 'Encounter no reconoce esta aplicación. En Claude, quita el conector y agrégalo otra vez.',
    pt: 'O Encounter não reconhece este aplicativo. No Claude, remova o conector e adicione de novo.',
  },
  badAddress: {
    en: 'This app asked to send you to an address it never registered, so Encounter stopped.',
    es: 'Esta aplicación pidió enviarte a una dirección que nunca registró, así que Encounter se detuvo.',
    pt: 'Este aplicativo pediu para enviar você a um endereço que nunca registrou, então o Encounter parou.',
  },
  notAdminTitle: { en: 'Claude is for admins here.', es: 'Aquí, Claude es para administradores.', pt: 'Aqui, o Claude é para administradores.' },
  notAdmin: {
    en: 'Only the people who run Encounter can connect Claude to it. Your account works as it always has, and nothing was shared.',
    es: 'Solo quienes administran Encounter pueden conectarle Claude. Tu cuenta funciona igual que siempre, y no se compartió nada.',
    pt: 'Só quem administra o Encounter pode conectar o Claude a ele. Sua conta funciona como sempre, e nada foi compartilhado.',
  },
  home: { en: 'Go to Encounter', es: 'Ir a Encounter', pt: 'Ir para o Encounter' },

  // /facilitate/claude
  title: { en: 'Claude', es: 'Claude', pt: 'Claude' },
  kicker: { en: 'Admins only', es: 'Solo administradores', pt: 'Só administradores' },
  dek: {
    en: 'Run your groups, check on translations and work through suggested edits from a chat. Every change is listed here, and you can put it back.',
    es: 'Lleva tus grupos, revisa las traducciones y atiende las correcciones sugeridas desde un chat. Cada cambio aparece aquí, y puedes revertirlo.',
    pt: 'Cuide dos seus grupos, confira as traduções e resolva as correções sugeridas por um chat. Cada mudança aparece aqui, e você pode desfazê-la.',
  },
  deskHint: { en: 'Connect Claude, and undo what it changed', es: 'Conecta Claude y deshaz lo que cambió', pt: 'Conecte o Claude e desfaça o que ele mudou' },
  accountHint: { en: 'Help running Encounter from a chat. Admins only.', es: 'Ayuda para llevar Encounter desde un chat. Solo administradores.', pt: 'Ajuda para cuidar do Encounter por um chat. Só administradores.' },
  open: { en: 'Open the Claude page', es: 'Abrir la página de Claude', pt: 'Abrir a página do Claude' },
  setUp: { en: 'Connect your Claude', es: 'Conecta tu Claude', pt: 'Conecte o seu Claude' },
  setUpHint: { en: 'Three steps, once. After that it works in Claude on your phone too.', es: 'Tres pasos, una sola vez. Después también funciona en Claude en tu teléfono.', pt: 'Três passos, uma vez só. Depois funciona também no Claude do celular.' },
  step1: {
    en: 'In Claude on the web, open Settings, then Connectors, and add a custom connector.',
    es: 'En Claude en la web, abre Configuración, luego Conectores, y agrega un conector personalizado.',
    pt: 'No Claude na web, abra Configurações, depois Conectores, e adicione um conector personalizado.',
  },
  step2: { en: 'Name it Encounter and paste this address:', es: 'Ponle Encounter y pega esta dirección:', pt: 'Dê o nome Encounter e cole este endereço:' },
  step3: { en: 'Choose Connect, sign in here, and approve.', es: 'Elige Conectar, entra aquí y aprueba.', pt: 'Escolha Conectar, entre aqui e aprove.' },
  copy: { en: 'Copy address', es: 'Copiar dirección', pt: 'Copiar endereço' },
  copied: { en: 'Copied', es: 'Copiada', pt: 'Copiado' },
  connected: { en: 'Connected', es: 'Conectado', pt: 'Conectado' },
  connectedHint: { en: 'A new password, or losing the admin role, disconnects it too.', es: 'Una contraseña nueva, o perder el rol de administrador, también lo desconecta.', pt: 'Uma senha nova, ou perder a função de administrador, também o desconecta.' },
  lastUsed: { en: 'Last used', es: 'Último uso', pt: 'Último uso' },
  since: { en: 'Connected', es: 'Conectado el', pt: 'Conectado em' },
  disconnect: { en: 'Disconnect', es: 'Desconectar', pt: 'Desconectar' },
  another: { en: 'Connect another Claude account', es: 'Conectar otra cuenta de Claude', pt: 'Conectar outra conta do Claude' },
  tryT: { en: 'Things to ask', es: 'Qué pedirle', pt: 'O que pedir' },
  try1: { en: 'Who in the Thursday group has missed the last two meetings?', es: '¿Quién del grupo del jueves faltó a las dos últimas reuniones?', pt: 'Quem do grupo de quinta faltou aos dois últimos encontros?' },
  try2: { en: 'Which pages still need Spanish?', es: '¿Qué páginas todavía no están en español?', pt: 'Quais páginas ainda não estão em espanhol?' },
  try3: { en: 'Read me the new suggested edits and what you’d do with each.', es: 'Léeme las correcciones nuevas y dime qué harías con cada una.', pt: 'Leia para mim as correções novas e diga o que você faria com cada uma.' },
  changesT: { en: 'What Claude changed', es: 'Lo que Claude cambió', pt: 'O que o Claude mudou' },
  changesHint: {
    en: 'Undo puts everything back, unless it’s been changed again since. Kept for 30 days. Each admin has their own list.',
    es: 'Deshacer lo regresa todo, a menos que haya cambiado otra vez. Se guarda 30 días. Cada administrador tiene su propia lista.',
    pt: 'Desfazer coloca tudo de volta, a menos que tenha mudado de novo. Fica 30 dias. Cada administrador tem a sua própria lista.',
  },
  noChanges: { en: 'Nothing yet. Changes show up here as they happen.', es: 'Nada todavía. Los cambios aparecen aquí conforme suceden.', pt: 'Nada ainda. As mudanças aparecem aqui conforme acontecem.' },
  undo: { en: 'Undo', es: 'Deshacer', pt: 'Desfazer' },
  undoing: { en: 'Undoing…', es: 'Deshaciendo…', pt: 'Desfazendo…' },
  undone: { en: 'Undone', es: 'Deshecho', pt: 'Desfeito' },
  privacyT: { en: 'What it can’t reach', es: 'A lo que no llega', pt: 'O que ele não alcança' },
  privacy: {
    en: 'Anyone else’s notes or notebook, their private answer, and the words, names and contacts in Talk messages. It can’t change passwords, roles, join codes or who belongs to a group.',
    es: 'Las notas o el cuaderno de otra persona, su respuesta privada, y las palabras, nombres y contactos de los mensajes de Habla con alguien. No puede cambiar contraseñas, roles, códigos para unirse ni quién pertenece a un grupo.',
    pt: 'As notas ou o caderno de outra pessoa, a resposta particular dela, e as palavras, nomes e contatos das mensagens do Fale com alguém. Ele não pode mudar senhas, funções, códigos de entrada nem quem pertence a um grupo.',
  },
} satisfies UiCopy;

/** What each changing tool did, for the list. The name or page it was about follows. */
export const CLAUDE_DID = {
  create_group: { en: 'Started a group', es: 'Creó un grupo', pt: 'Criou um grupo' },
  update_group: { en: 'Changed a group', es: 'Cambió un grupo', pt: 'Mudou um grupo' },
  take_attendance: { en: 'Took attendance', es: 'Pasó lista', pt: 'Fez a chamada' },
  set_talk_status: { en: 'Marked a Talk message', es: 'Marcó un mensaje de Habla con alguien', pt: 'Marcou uma mensagem do Fale com alguém' },
  suggest_edit: { en: 'Suggested an edit', es: 'Sugirió una corrección', pt: 'Sugeriu uma correção' },
  review_suggestion: { en: 'Reviewed a suggested edit', es: 'Revisó una corrección sugerida', pt: 'Revisou uma correção sugerida' },
  mark_done: { en: 'Updated your progress', es: 'Actualizó tu avance', pt: 'Atualizou seu progresso' },
  save_my_note: { en: 'Saved your note', es: 'Guardó tu nota', pt: 'Salvou sua nota' },
  log_practice: { en: 'Updated your practice days', es: 'Actualizó tus días de práctica', pt: 'Atualizou seus dias de prática' },
  my_notebook: { en: 'Changed your notebooks', es: 'Cambió tus cuadernos', pt: 'Mudou seus cadernos' },
  save_notebook_answer: { en: 'Wrote in your notebook', es: 'Escribió en tu cuaderno', pt: 'Escreveu no seu caderno' },
  undo_change: { en: 'Undid a change', es: 'Deshizo un cambio', pt: 'Desfez uma mudança' },
} satisfies UiCopy;

export const UNDO_PROBLEM = {
  unknown: { en: 'That change can’t be found.', es: 'No encontramos ese cambio.', pt: 'Não encontramos essa mudança.' },
  running: { en: 'That change is still running. Try again in a moment.', es: 'Ese cambio todavía está en curso. Inténtalo en un momento.', pt: 'Essa mudança ainda está em andamento. Tente daqui a pouco.' },
  already: { en: 'That was already undone.', es: 'Ya estaba deshecho.', pt: 'Já estava desfeito.' },
  nothing: { en: 'There’s nothing left to put back.', es: 'Ya no queda nada que regresar.', pt: 'Não resta nada para colocar de volta.' },
  changed: { en: 'It’s been changed again since. Undo the later change first, or fix it in the app.', es: 'Cambió otra vez desde entonces. Deshaz primero el cambio más reciente, o corrígelo en la aplicación.', pt: 'Mudou de novo desde então. Desfaça primeiro a mudança mais recente, ou corrija no aplicativo.' },
  used: { en: 'Something newer depends on it, like people who joined or answers written since. Archive the group, or undo the later changes first.', es: 'Algo más reciente depende de esto, como personas que se unieron o respuestas escritas después. Archiva el grupo, o deshaz primero los cambios más recientes.', pt: 'Algo mais recente depende disso, como pessoas que entraram ou respostas escritas depois. Arquive o grupo, ou desfaça primeiro as mudanças mais recentes.' },
  failed: { en: 'That didn’t work. Nothing was changed.', es: 'No funcionó. No se cambió nada.', pt: 'Não funcionou. Nada foi mudado.' },
} satisfies UiCopy<UndoProblem | 'failed'>;
