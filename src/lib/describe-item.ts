import 'server-only';
import { getLibrary, getQuestions, getSessions } from './content';
import { getLessons } from './study';
import { getPractices } from './practices';
import { pick, t, type Lang } from './i18n';

const LESSON = { en: 'Lesson', es: 'Lección', pt: 'Lição' };

/** Turns an item key ('course:3', 'study:2', 'question:hell', 'library:roots/praus', 'practice:lament') back into a title and link. */
export function describeItem(key: string, lang: Lang): { title: string; href: string; kind: string } {
  const [kind, id = ''] = key.split(':');
  if (kind === 'course') {
    const s = getSessions(lang).find((x) => String(x.n) === id);
    return { kind, title: s ? `${t('session', lang)} ${s.n}: ${s.title}` : key, href: `/course/${id}` };
  }
  if (kind === 'study') {
    const l = getLessons(lang).find((x) => String(x.n) === id);
    return { kind, title: l ? `${pick(LESSON, lang)} ${l.n}: ${l.title}` : key, href: `/study/${id}` };
  }
  if (kind === 'question') {
    const q = getQuestions(lang).find((x) => x.slug === id);
    return { kind, title: q?.title ?? key, href: `/questions/${id}` };
  }
  if (kind === 'practice') {
    const p = getPractices(lang).find((x) => x.slug === id);
    return { kind, title: p?.title ?? key, href: `/practices/${id}` };
  }
  const [section, slug] = id.split('/');
  const a = getLibrary()[section]?.articles.find((x) => x.slug === slug);
  return { kind, title: a ? pick(a.title, lang) : key, href: `/library/${id}` };
}
