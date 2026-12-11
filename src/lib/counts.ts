import 'server-only';
import { getSessions } from './content';
import { getLessons } from './study';
import { numberWord, type Lang } from './i18n';

/**
 * Course counts in words, taken from the content itself (F56, F59, F103). Copy never types a count:
 * it writes `{sessions}` or `{lessons}` (`{Sessions}`, `{Lessons}` at the start of a sentence) and
 * passes through `withCounts`. tests/counts.test.ts fails on a count word typed into copy.
 */
export function courseCounts(lang: Lang) {
  return { sessions: getSessions(lang).length, lessons: getLessons(lang).length };
}

export function withCounts(text: string, lang: Lang): string {
  const n = courseCounts(lang);
  return text.replace(/\{(sessions|lessons|Sessions|Lessons)\}/g, (_, key: string) =>
    numberWord(n[key.toLowerCase() as 'sessions' | 'lessons'], lang, { feminine: true, capital: key[0] === key[0].toUpperCase() }),
  );
}
