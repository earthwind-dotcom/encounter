import { pick, type Lang } from './i18n';
import { PUBLIC_PATHWAY_SLUG } from './routes';

/**
 * Who can open what: the one place the account gate is decided.
 *
 * Open to anyone (the front door): the home page, About, Talk, every Hard Question in full,
 * the course overview and Session 1, the On Its Own Terms overview and Lesson 1, the
 * Library index and its section pages, "In plain words" (the pathway offer), and search.
 *
 * A free account opens the depth: Sessions 2 to 13, Lessons 2 to 19, the full Library articles,
 * "How the group version works" (the pathway pages, now under /facilitate/pathway), the study
 * notebook and the word-study tool, plus everything that saves (progress, notes, groups).
 * /account and the facilitator desk need a signed-in user as before; the desk and the
 * facilitators' gospel guide also need the facilitator role, checked on the page.
 *
 * Pure, with no server imports, so pages, client components and tests all share it.
 */
export type Locked =
  | { kind: 'session'; n: number }
  | { kind: 'lesson'; n: number }
  | { kind: 'library'; section: string; slug: string }
  | { kind: 'pathway'; slug: string }
  | { kind: 'notebook' }
  | { kind: 'words' }
  | { kind: 'members'; path: string };

/** Pathway pages anyone can read. "In plain words" is the invitation, never behind a login. */
export const PUBLIC_PATHWAY = new Set([PUBLIC_PATHWAY_SLUG]);

const pathOnly = (href: string) => {
  const p = href.split(/[?#]/)[0].replace(/\/+$/, '');
  return p === '' ? '/' : p;
};

/** What a path needs an account for, or null when anyone can open it. */
export function gateFor(href: string): Locked | null {
  const path = pathOnly(href);
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/course\/(\d+)$/))) {
    const n = Number(m[1]);
    return n <= 1 ? null : { kind: 'session', n };
  }
  if ((m = path.match(/^\/study\/(\d+)$/))) {
    const n = Number(m[1]);
    return n <= 1 ? null : { kind: 'lesson', n };
  }
  if (path === '/study/notebook') return { kind: 'notebook' };
  if (path === '/study/words') return { kind: 'words' };
  if ((m = path.match(/^\/library\/([^/]+)\/([^/]+)$/))) return { kind: 'library', section: m[1], slug: m[2] };
  if ((m = path.match(/^\/course\/pathway\/([^/]+)$/))) return PUBLIC_PATHWAY.has(m[1]) ? null : { kind: 'pathway', slug: m[1] };
  // How the group version works: member reading, with the facilitators.
  if ((m = path.match(/^\/facilitate\/pathway\/([^/]+)$/))) return { kind: 'pathway', slug: m[1] };
  // Before your first night (F125): the leaders' track, with the facilitators.
  if (path === '/facilitate/first-night' || path.startsWith('/facilitate/first-night/')) return { kind: 'members', path };
  if (path === '/course/gospel-plainly' || path === '/facilitate/gospel-plainly' || path === '/facilitate/group-kit' || path === '/facilitate/group-kit/run-sheet') return { kind: 'members', path };
  return null;
}

export const isPublic = (href: string) => gateFor(href) === null;
export const canOpen = (href: string, signedIn: boolean) => signedIn || isPublic(href);

/** A `next` value that can only point back into this site. */
export function safeNext(next: unknown, fallback = '/'): string {
  if (typeof next !== 'string' || !next.startsWith('/')) return fallback;
  // Read it the way a browser will, which drops tabs and line breaks and takes a backslash for a slash.
  try {
    if (new URL(next, 'https://here.invalid').origin !== 'https://here.invalid') return fallback;
  } catch {
    return fallback;
  }
  return next;
}

/** Mark the lessons of a course outline the viewer can't open yet. */
export function withLocks<M extends { lessons: { href: string; locked?: boolean }[] }>(modules: M[], signedIn: boolean): M[] {
  return modules.map((m) => ({ ...m, lessons: m.lessons.map((l) => ({ ...l, locked: !canOpen(l.href, signedIn) })) }));
}

/** The name of the pathway material now that it lives with the facilitators. */
export const GROUP_VERSION = { en: 'How the group version works', es: 'Cómo funciona la versión en grupo', pt: 'Como funciona a versão em grupo' };

export const signupHref = (next: string) => `/signup?next=${encodeURIComponent(next)}`;

const W = {
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  lesson: { en: 'Lesson', es: 'Lección', pt: 'Lição' },
  free: { en: 'is free with an account', es: 'es gratis con una cuenta', pt: 'é grátis com uma conta' },
  back: { en: 'Back to', es: 'Volver a', pt: 'Voltar para' },
};

/**
 * What the sign-up page says when it knows where the visitor was going: the headline names the
 * thing it unlocks, and a link goes back to it. `title` is the page's own title when known.
 */
export function unlockCopy(next: string | null, lang: Lang, title?: string): { heading: string; back?: { href: string; label: string } } | null {
  if (!next) return null;
  const free = pick(W.free, lang);
  const back = (label: string) => ({ href: next, label: `${pick(W.back, lang)} ${label}` });
  const path = pathOnly(next);
  if (path === '/search') {
    return { heading: pick({ en: 'The Library and every session are free with an account', es: 'La biblioteca y cada sesión son gratis con una cuenta', pt: 'A biblioteca e cada sessão são grátis com uma conta' }, lang), back: back(pick({ en: 'your search', es: 'tu búsqueda', pt: 'sua busca' }, lang)) };
  }
  const gate = gateFor(next);
  if (!gate) {
    // From a group's join link (/join/CODE): the account comes first, then one tap to join.
    if (/^\/join\/[^/]+$/.test(path)) {
      return { heading: pick({ en: 'Make your free account, then join your group', es: 'Crea tu cuenta gratis y luego únete a tu grupo', pt: 'Crie sua conta grátis e depois entre no seu grupo' }, lang), back: back(pick({ en: 'the invitation', es: 'la invitación', pt: 'o convite' }, lang)) };
    }
    if (path === '/library' || path.startsWith('/library/')) {
      return { heading: pick({ en: 'The Library is free with an account', es: 'La biblioteca es gratis con una cuenta', pt: 'A biblioteca é grátis com uma conta' }, lang), back: back(pick({ en: 'the Library', es: 'la biblioteca', pt: 'a biblioteca' }, lang)) };
    }
    return null;
  }
  switch (gate.kind) {
    case 'session': {
      const name = `${pick(W.session, lang)} ${gate.n}`;
      return { heading: `${name} ${free}`, back: back(name) };
    }
    case 'lesson': {
      const name = `${pick(W.lesson, lang)} ${gate.n}`;
      return { heading: `${name} ${free}`, back: back(name) };
    }
    case 'library':
      return {
        heading: pick({ en: 'The Library is free with an account', es: 'La biblioteca es gratis con una cuenta', pt: 'A biblioteca é grátis com uma conta' }, lang),
        back: back(title ? `“${title}”` : pick({ en: 'the Library', es: 'la biblioteca', pt: 'a biblioteca' }, lang)),
      };
    case 'notebook':
      return { heading: pick({ en: 'Your study notebook is free with an account', es: 'Tu cuaderno de estudio es gratis con una cuenta', pt: 'Seu caderno de estudo é grátis com uma conta' }, lang), back: { href: '/study', label: `${pick(W.back, lang)} ${pick({ en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' }, lang)}` } };
    case 'words':
      return { heading: pick({ en: 'Word study is free with an account', es: 'El estudio de palabras es gratis con una cuenta', pt: 'O estudo de palavras é grátis com uma conta' }, lang), back: { href: '/study', label: `${pick(W.back, lang)} ${pick({ en: 'On Its Own Terms', es: 'En sus propios términos', pt: 'Nos termos dela' }, lang)}` } };
    case 'pathway':
      return { heading: `${pick(GROUP_VERSION, lang)}: ${pick({ en: 'free with an account', es: 'gratis con una cuenta', pt: 'grátis com uma conta' }, lang)}`, back: { href: '/course', label: `${pick(W.back, lang)} ${pick({ en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' }, lang)}` } };
    case 'members':
      return { heading: title ? `“${title}” ${free}` : pick({ en: 'This page is free with an account', es: 'Esta página es gratis con una cuenta', pt: 'Esta página é grátis com uma conta' }, lang), back: { href: '/course', label: `${pick(W.back, lang)} ${pick({ en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' }, lang)}` } };
  }
}
