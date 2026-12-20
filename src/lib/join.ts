import type { Lang } from './i18n';
import { asGroupCourse, GROUP_COURSES, isStudyCourse } from './group-course';
import { TRACK_META } from './study-tracks';

/**
 * The group join link: /join/CODE. Pure, so pages, the table card and tests share it.
 * The privacy sentence is the one the privacy notice uses ("If you join a group"), kept here so
 * the join page, the table card and the notice can never drift apart.
 */
export const GROUP_PRIVACY: Record<Lang, string> = {
  en: 'The group’s leaders can see your name, which course sessions you’ve marked done, and whether you came to each meeting (they keep that list, and only they see it). Not your notes, and not your answer to where you are with following Jesus. You can leave a group at any time from your page. If you post in the group’s forum, everyone in the group, people who join later, its leaders and Encounter’s admins can read it with your name. It stays there if you leave, until you delete it.',
  es: 'Quienes dirigen el grupo pueden ver tu nombre, qué sesiones del curso marcaste como hechas y si viniste a cada reunión (esa lista la llevan ellos y solo ellos la ven). No tus notas, ni tu respuesta sobre dónde estás en cuanto a seguir a Jesús. Puedes salir de un grupo cuando quieras desde tu página. Si publicas en el foro del grupo, todos en el grupo, quienes se unan después, quienes lo dirigen y los administradores de Encounter pueden leerlo con tu nombre. Ahí se queda si sales, hasta que lo borres.',
  pt: 'Quem conduz o grupo pode ver seu nome, quais sessões do curso você marcou como feitas e se você veio a cada encontro (essa lista é deles, e só eles a veem). Não suas notas, nem sua resposta sobre onde você está em relação a seguir Jesus. Você pode sair de um grupo quando quiser pela sua página. Se você publicar no fórum do grupo, todos no grupo, quem entrar depois, quem o conduz e os administradores do Encounter podem ler com seu nome. A publicação fica lá se você sair, até você apagá-la.',
};

/** The same promise for a group that runs On Its Own Terms: lessons instead of sessions. */
export const GROUP_PRIVACY_STUDY: Record<Lang, string> = {
  en: 'The group’s leaders can see your name, which On Its Own Terms lessons you’ve marked done, and whether you came to each meeting (they keep that list, and only they see it). Not your notes or notebook, and not your answer to where you are with following Jesus. You can leave a group at any time from your page. If you post in the group’s forum, everyone in the group, people who join later, its leaders and Encounter’s admins can read it with your name. It stays there if you leave, until you delete it.',
  es: 'Quienes dirigen el grupo pueden ver tu nombre, qué lecciones de En sus propios términos marcaste como hechas y si viniste a cada reunión (esa lista la llevan ellos y solo ellos la ven). No tus notas ni tu cuaderno, ni tu respuesta sobre dónde estás en cuanto a seguir a Jesús. Puedes salir de un grupo cuando quieras desde tu página. Si publicas en el foro del grupo, todos en el grupo, quienes se unan después, quienes lo dirigen y los administradores de Encounter pueden leerlo con tu nombre. Ahí se queda si sales, hasta que lo borres.',
  pt: 'Quem conduz o grupo pode ver seu nome, quais lições de Nos termos dela você marcou como feitas e se você veio a cada encontro (essa lista é deles, e só eles a veem). Não suas notas nem seu caderno, nem sua resposta sobre onde você está em relação a seguir Jesus. Você pode sair de um grupo quando quiser pela sua página. Se você publicar no fórum do grupo, todos no grupo, quem entrar depois, quem o conduz e os administradores do Encounter podem ler com seu nome. A publicação fica lá se você sair, até você apagá-la.',
};

/** What the leader of a group running `course` can see, in the member's language. */
export const groupPrivacy = (course: string, lang: Lang) => {
  const c = asGroupCourse(course);
  // The six say the same as On Its Own Terms, with their own name in it.
  return isStudyCourse(c) ? GROUP_PRIVACY_STUDY[lang].replace(TRACK_META.basics.name[lang], GROUP_COURSES[c].name[lang]) : GROUP_PRIVACY[lang];
};

export const joinPath = (code: string) => `/join/${encodeURIComponent(code)}`;

/** The full link for a QR code or a text message. */
export const joinUrl = (origin: string, code: string) => `${origin.replace(/\/$/, '')}${joinPath(code)}`;

/** The same link without the scheme, short enough to type from a printed card. */
export const shortJoinUrl = (origin: string, code: string) => joinUrl(origin, code).replace(/^https?:\/\//, '');

/** Only a leader's first name is shown to people outside the group. */
export const firstName = (name: string | null | undefined) => (name ?? '').trim().split(/\s+/)[0] ?? '';

/** Where "Ask us about a group" goes: the Talk form with the church topic chosen. */
export const ASK_ABOUT_GROUP = '/talk?topic=church';
