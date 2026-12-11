import 'server-only';
import type { Db } from './db';
import type { Lang } from './i18n';
import { describeItem } from './describe-item';
import { allFields } from './study';
import { mergeWritings, pageNotes, studyAnswers, type Writing } from './you';

/** Everything one member has written, newest first, described in their language. */
export async function loadWritings(db: Db, userId: number, lang: Lang): Promise<Writing[]> {
  const [notes, answers] = await Promise.all([pageNotes(db, userId), studyAnswers(db, userId)]);
  const fields = new Map(allFields(lang).map((f) => [f.id, { label: f.label, lessonN: f.lesson.n }]));
  return mergeWritings(notes, answers, (k) => describeItem(k, lang), (id) => fields.get(id));
}
