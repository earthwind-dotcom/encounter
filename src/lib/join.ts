import type { Lang } from './i18n';

/**
 * The group join link: /join/CODE. Pure, so pages, the table card and tests share it.
 * The privacy sentence is the one the privacy notice uses ("If you join a group"), kept here so
 * the join page, the table card and the notice can never drift apart.
 */
export const GROUP_PRIVACY: Record<Lang, string> = {
  en: 'The group’s facilitator can see your name and which course sessions you’ve marked done. Not your notes, and not your answer to where you are with following Jesus. You can leave a group at any time from your page.',
  es: 'El facilitador del grupo puede ver tu nombre y qué sesiones del curso marcaste como hechas. No tus notas, ni tu respuesta sobre dónde estás en cuanto a seguir a Jesús. Puedes salir de un grupo cuando quieras desde tu página.',
  pt: 'O facilitador do grupo pode ver seu nome e quais sessões do curso você marcou como feitas. Não suas notas, nem sua resposta sobre onde você está em relação a seguir Jesus. Você pode sair de um grupo quando quiser pela sua página.',
};

/** The same promise for a group that runs Reading the Bible Well: lessons instead of sessions. */
export const GROUP_PRIVACY_STUDY: Record<Lang, string> = {
  en: 'The group’s facilitator can see your name and which Reading the Bible Well lessons you’ve marked done. Not your notes or notebook, and not your answer to where you are with following Jesus. You can leave a group at any time from your page.',
  es: 'El facilitador del grupo puede ver tu nombre y qué lecciones de Leer bien la Biblia marcaste como hechas. No tus notas ni tu cuaderno, ni tu respuesta sobre dónde estás en cuanto a seguir a Jesús. Puedes salir de un grupo cuando quieras desde tu página.',
  pt: 'O facilitador do grupo pode ver seu nome e quais lições de Ler bem a Bíblia você marcou como feitas. Não suas notas nem seu caderno, nem sua resposta sobre onde você está em relação a seguir Jesus. Você pode sair de um grupo quando quiser pela sua página.',
};

/** What the leader of a group running `course` can see, in the member's language. */
export const groupPrivacy = (course: string, lang: Lang) => (course === 'study' ? GROUP_PRIVACY_STUDY : GROUP_PRIVACY)[lang];

export const joinPath = (code: string) => `/join/${encodeURIComponent(code)}`;

/** The full link for a QR code or a text message. */
export const joinUrl = (origin: string, code: string) => `${origin.replace(/\/$/, '')}${joinPath(code)}`;

/** The same link without the scheme, short enough to type from a printed card. */
export const shortJoinUrl = (origin: string, code: string) => joinUrl(origin, code).replace(/^https?:\/\//, '');

/** Only a leader's first name is shown to people outside the group. */
export const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Where "Ask us about a group" goes: the Talk form with the church topic chosen. */
export const ASK_ABOUT_GROUP = '/talk?topic=church';
