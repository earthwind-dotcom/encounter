import 'server-only';
import { getLibrary, getQuestions, getSessions } from './content';
import { getLessons } from './study';
import { getPractices } from './practices';
import { getFollowPieces } from './follow';
import { pick, t, type Lang } from './i18n';
import { COURSE_CHANGED_KEY, FIRST_IMPRESSION_KEY, STUDY_CHANGED_KEY } from './finish';
import { RHYTHM, RHYTHM_HREF, SERVE_KEY, STAGE_NAMES, THRESHOLD_HREF, THRESHOLD_KEY } from './follow-copy';
import { sessionReflections } from './depth';
import { DEPTH } from './depth-copy';

const LESSON = { en: 'Lesson', es: 'Lección', pt: 'Lição' };

const FIXED_NOTES: Record<string, { title: Record<Lang, string>; href: string }> = {
  [FIRST_IMPRESSION_KEY]: { title: { en: 'Your first impression of Mark 1', es: 'Tu primera impresión de Marcos 1', pt: 'Sua primeira impressão de Marcos 1' }, href: '/course/1#first-impression' },
  [COURSE_CHANGED_KEY]: { title: { en: 'Has anything changed? (the course)', es: '¿Ha cambiado algo? (el curso)', pt: 'Algo mudou? (o curso)' }, href: '/course/complete' },
  [THRESHOLD_KEY]: { title: STAGE_NAMES.threshold, href: `${THRESHOLD_HREF}#notebook` },
  [SERVE_KEY]: { title: { en: `${RHYTHM.serveTitle.en} (${STAGE_NAMES.rhythm.en})`, es: `${RHYTHM.serveTitle.es} (${STAGE_NAMES.rhythm.es})`, pt: `${RHYTHM.serveTitle.pt} (${STAGE_NAMES.rhythm.pt})` }, href: `${RHYTHM_HREF}#serve` },
  [STUDY_CHANGED_KEY]: { title: { en: 'Has anything changed? (Reading the Bible Well)', es: '¿Ha cambiado algo? (Leer bien la Biblia)', pt: 'Algo mudou? (Ler bem a Bíblia)' }, href: '/study/complete' },
};

/** Turns an item key ('course:3', 'study:2', 'question:hell', 'library:roots/praus', 'practice:lament') back into a title and link. */
export function describeItem(key: string, lang: Lang): { title: string; href: string; kind: string } {
  const [kind, id = ''] = key.split(':');
  // Notes kept under a fixed key (src/lib/finish.ts), not under a session or lesson.
  const fixed = FIXED_NOTES[key];
  if (fixed) return { kind, title: pick(fixed.title, lang), href: fixed.href };
  // A session's saved reflection (src/lib/depth.ts): course:<n>/reflect/<id>.
  const reflect = kind === 'course' ? /^(\d+)\/reflect\/([a-z0-9-]+)$/.exec(id) : null;
  if (reflect) {
    const s = getSessions(lang).find((x) => String(x.n) === reflect[1]);
    const prompt = s && sessionReflections(s, lang).find((r) => r.id === reflect[2])?.prompt.replace(/<[^>]+>/g, '');
    return { kind, title: s ? `${t('session', lang)} ${s.n}, ${pick(DEPTH.reflectKicker, lang).toLowerCase()}: ${prompt ?? s.title}` : key, href: `/course/${reflect[1]}#reflect-${reflect[2]}` };
  }
  if (kind === 'course') {
    const s = getSessions(lang).find((x) => String(x.n) === id);
    return { kind, title: s ? `${t('session', lang)} ${s.n}: ${s.title}` : key, href: `/course/${id}` };
  }
  if (kind === 'study') {
    const l = getLessons(lang).find((x) => String(x.n) === id);
    return { kind, title: l ? `${pick(LESSON, lang)} ${l.pos}: ${l.title}` : key, href: `/study/${id}` };
  }
  if (kind === 'question') {
    const q = getQuestions(lang).find((x) => x.slug === id);
    return { kind, title: q?.title ?? key, href: `/questions/${id}` };
  }
  if (kind === 'practice') {
    const p = getPractices(lang).find((x) => x.slug === id);
    return { kind, title: p?.title ?? key, href: `/practices/${id}` };
  }
  if (kind === 'follow') {
    const f = getFollowPieces(lang).find((x) => x.slug === id && x.track);
    if (f) return { kind, title: f.title, href: `/follow/${f.track}/${f.slug}#notebook` };
  }
  const [section, slug] = id.split('/');
  const a = getLibrary()[section]?.articles.find((x) => x.slug === slug);
  return { kind, title: a ? pick(a.title, lang) : key, href: `/library/${id}` };
}
