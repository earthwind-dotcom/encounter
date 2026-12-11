import type { Lang } from './i18n';
import type { PathState } from './learner-home';

type T = Record<Lang, string>;

/**
 * "Before your first night" (critic panel F125): a short track for a new group leader, under the
 * facilitator desk. Six pieces in two parts, each with a checklist, one thing to try and an
 * "I've done this" mark kept in the progress table under `leader:first-night/<slug>`. Built from the
 * group night kit, the sessions' facilitator notes and The Gospel, Plainly; it sets no new policy.
 *
 * Pure and dependency-free: pages and tests share it.
 */
export const FIRST_NIGHT_TRACK = 'first-night';
export const FIRST_NIGHT_HREF = '/facilitate/first-night';
export const FIRST_NIGHT_SUMMARY_HREF = `${FIRST_NIGHT_HREF}/summary`;
export const firstNightHref = (slug: string) => `${FIRST_NIGHT_HREF}/${slug}`;
/** The progress key for "I've done this" (accepted by ITEM_KEY in src/lib/courses.ts). */
export const firstNightKey = (slug: string) => `leader:${FIRST_NIGHT_TRACK}/${slug}`;

export const FIRST_NIGHT_PARTS = {
  ready: {
    badge: '1',
    title: { en: 'Get ready to lead', es: 'Prepárate para guiar', pt: 'Prepare-se para conduzir' },
    q: { en: 'The shape of the night, the conversation, and the questions you can’t answer.', es: 'La forma de la noche, la conversación y las preguntas que no sabes responder.', pt: 'O formato da noite, a conversa e as perguntas que você não sabe responder.' },
  },
  care: {
    badge: '2',
    title: { en: 'Care for the people', es: 'Cuida a las personas', pt: 'Cuide das pessoas' },
    q: { en: 'Painful moments, honest invitations, and what happens after everyone goes home.', es: 'Momentos dolorosos, invitaciones honestas y lo que pasa cuando todos se van a casa.', pt: 'Momentos dolorosos, convites honestos e o que acontece depois que todos vão para casa.' },
  },
} satisfies Record<string, { badge: string; title: T; q: T }>;
export type FirstNightPart = keyof typeof FIRST_NIGHT_PARTS;

/**
 * Each stop's state on the path: done ones, the first not-done one is "here", the one after it
 * "next", the rest "ahead". All done: no here and no next.
 */
export function trackStates(slugs: string[], done: Set<string>): Record<string, PathState> {
  const out: Record<string, PathState> = {};
  let here = -1;
  slugs.forEach((s, i) => {
    if (done.has(firstNightKey(s))) out[s] = 'done';
    else if (here < 0) {
      here = i;
      out[s] = 'here';
    } else out[s] = 'ahead';
  });
  if (here >= 0) {
    const after = slugs.slice(here + 1).find((s) => out[s] === 'ahead');
    if (after) out[after] = 'next';
  }
  return out;
}

export const FN = {
  name: { en: 'Before your first night', es: 'Antes de tu primera noche', pt: 'Antes da sua primeira noite' },
  title: { en: 'Lead your first group night with confidence.', es: 'Guía tu primera noche de grupo con confianza.', pt: 'Conduza sua primeira noite de grupo com confiança.' },
  dek: {
    en: 'Six short pieces for a new table leader, about twenty-five minutes in all. Each one ends with a short checklist and one thing to try with your team. Nothing here is new policy: it gathers the group night kit, the sessions’ facilitator notes and The Gospel, Plainly into an order you can walk before the first night.',
    es: 'Seis textos breves para quien va a guiar una mesa por primera vez, unos veinticinco minutos en total. Cada uno termina con una lista corta y una cosa para probar con tu equipo. Nada de esto es una política nueva: reúne el kit para la noche de grupo, las notas para facilitar de cada sesión y El evangelio, en claro en un orden que puedes recorrer antes de la primera noche.',
    pt: 'Seis textos curtos para quem vai conduzir uma mesa pela primeira vez, uns vinte e cinco minutos no total. Cada um termina com uma lista curta e uma coisa para experimentar com sua equipe. Nada aqui é uma política nova: reúne o kit da noite de grupo, as notas para facilitar de cada sessão e O evangelho, com clareza numa ordem que você pode percorrer antes da primeira noite.',
  },
  dekShort: {
    en: 'Six short pieces, each with a checklist and one thing to try, before you lead your first night.',
    es: 'Seis textos breves, cada uno con una lista y una cosa para probar, antes de guiar tu primera noche.',
    pt: 'Seis textos curtos, cada um com uma lista e uma coisa para experimentar, antes de conduzir sua primeira noite.',
  },
  kicker: { en: 'For new group leaders', es: 'Para quienes guían por primera vez', pt: 'Para quem conduz pela primeira vez' },
  label: { en: 'Before your first night, step by step', es: 'Antes de tu primera noche, paso a paso', pt: 'Antes da sua primeira noite, passo a passo' },
  stepsDone: { en: 'steps done', es: 'pasos hechos', pt: 'passos feitos' },
  of: { en: 'of', es: 'de', pt: 'de' },
  minutes: { en: 'min', es: 'min', pt: 'min' },
  about25: { en: 'About 25 minutes', es: 'Unos 25 minutos', pt: 'Uns 25 minutos' },
  anyOrder: { en: 'Any order works; this one builds.', es: 'Sirve cualquier orden; este va de menos a más.', pt: 'Qualquer ordem serve; esta vai do mais simples ao mais delicado.' },
  privateMark: { en: 'Your marks are private to you.', es: 'Tus marcas son solo para ti.', pt: 'Suas marcas são só suas.' },
  tryIt: { en: 'Try it', es: 'Pruébalo', pt: 'Experimente' },
  checklist: { en: 'Before you go in', es: 'Antes de entrar', pt: 'Antes de entrar' },
  builtFrom: { en: 'Built from', es: 'Hecho a partir de', pt: 'Feito a partir de' },
  markDone: { en: 'I’ve done this', es: 'Ya lo hice', pt: 'Já fiz isto' },
  done: { en: 'Done', es: 'Hecho', pt: 'Feito' },
  next: { en: 'Next step', es: 'Paso siguiente', pt: 'Próximo passo' },
  back: { en: 'Back to the whole track', es: 'Volver a todo el recorrido', pt: 'Voltar a todo o percurso' },
  step: { en: 'Step', es: 'Paso', pt: 'Passo' },
  summaryLink: { en: 'One page to print', es: 'Una página para imprimir', pt: 'Uma página para imprimir' },
  summaryTitle: { en: 'Your first night on one page', es: 'Tu primera noche en una página', pt: 'Sua primeira noite em uma página' },
  summaryBody: {
    en: 'Every checklist from the track, the shape of the night and what to do if someone isn’t safe. Print it and bring it.',
    es: 'Todas las listas del recorrido, la forma de la noche y qué hacer si alguien no está a salvo. Imprímela y llévala.',
    pt: 'Todas as listas do percurso, o formato da noite e o que fazer se alguém não estiver seguro. Imprima e leve.',
  },
  print: { en: 'Print this page', es: 'Imprimir esta página', pt: 'Imprimir esta página' },
  shape: { en: 'The shape of the night', es: 'La forma de la noche', pt: 'O formato da noite' },
  safeTitle: { en: 'If someone is not safe', es: 'Si alguien no está a salvo', pt: 'Se alguém não estiver seguro' },
  safeBody: {
    en: 'Move the group on gently. One of the team talks with them privately, straight away. Point them to real help first (the Talk page on Encounter lists it). Follow your church’s safeguarding policy; if anyone is in danger, call emergency services. Never promise to keep a secret that keeps someone in danger.',
    es: 'Lleva al grupo con suavidad a otro tema. Alguien del equipo habla en privado con esa persona, de inmediato. Primero diríjanla a ayuda real (la página Habla con alguien de Encounter la tiene). Sigan la política de protección de su iglesia; si alguien está en peligro, llamen a los servicios de emergencia. Nunca prometan guardar un secreto que mantiene a alguien en peligro.',
    pt: 'Leve o grupo com delicadeza para outro assunto. Alguém da equipe conversa com a pessoa em particular, na mesma hora. Primeiro indique ajuda real (a página Fale com alguém do Encounter tem). Sigam a política de proteção da sua igreja; se alguém estiver em perigo, liguem para os serviços de emergência. Nunca prometam guardar um segredo que mantém alguém em perigo.',
  },
  deskLine: { en: 'New to leading a group? Start with Before your first night', es: '¿Es tu primera vez guiando un grupo? Empieza por Antes de tu primera noche', pt: 'Primeira vez conduzindo um grupo? Comece por Antes da sua primeira noite' },
  kitLine: { en: 'Before your first night', es: 'Antes de tu primera noche', pt: 'Antes da sua primeira noite' },
  finishKicker: { en: 'Take it with you', es: 'Llévatelo', pt: 'Leve com você' },
  team: { en: 'Walk it with your team', es: 'Recórrelo con tu equipo', pt: 'Percorra com sua equipe' },
  teamBody: {
    en: 'Read a piece each before you meet, then do the “try it” steps together. Three of them are meant for the whole team: the run sheet, the plan for someone who isn’t safe, and the debrief.',
    es: 'Lean un texto cada uno antes de reunirse y luego hagan juntos los pasos de «pruébalo». Tres de ellos son para todo el equipo: la hoja de la noche, el plan para alguien que no está a salvo y la revisión.',
    pt: 'Leiam um texto cada um antes de se reunir e depois façam juntos os passos de “experimente”. Três deles são para a equipe toda: o roteiro, o plano para alguém que não está seguro e a conversa depois.',
  },
} satisfies Record<string, T>;
