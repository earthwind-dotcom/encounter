import type { Metadata } from 'next';
import { getLang } from '@/lib/lang';
import { requireMember } from '@/lib/session';
import { getDb } from '@/lib/db';
import { completedKeys } from '@/lib/learner';
import { getLessons, lessonKey } from '@/lib/study';
import { countEntries, listStudies } from '@/lib/notebook';
import { pick } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { FINISH, STUDY_CHANGED_KEY, STUDY_FINISH as F } from '@/lib/finish';
import { withCounts } from '@/lib/counts';
import { FinishPage } from '@/components/finish-page';
import { STUDY_COPY as C } from '../copy';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${pick(F.title, lang)} · ${pick(C.course, lang)}`, robots: { index: false, follow: true } };
}

/** Where finishing the last Reading the Bible Well lesson lands. */
export default async function StudyCompletePage() {
  const user = await requireMember('/study/complete');
  const lang = await getLang();
  const db = await getDb();
  const lessons = getLessons(lang);
  const [done, answers, studies, reflection] = await Promise.all([
    completedKeys(user.id),
    countEntries(db, user.id),
    listStudies(db, user.id),
    db.query<{ body: string }>('SELECT body FROM notes WHERE user_id = $1 AND item_key = $2', [user.id, STUDY_CHANGED_KEY]),
  ]);
  const open = lessons.filter((l) => !done.has(lessonKey(l.n)));
  const lesson = pick(C.lesson, lang);

  return (
    <FinishPage
      lang={lang}
      kicker={pick(F.kicker, lang)}
      title={pick(open.length ? F.titlePartial : F.title, lang)}
      dek={pick(F.dek, lang)}
      photo={PHOTOS.hero}
      of={pick(F.of, lang)}
      stats={[
        { label: pick(F.walked, lang), value: lessons.length - open.length, total: lessons.length },
        { label: pick(F.answers, lang), value: answers },
        { label: pick(F.passages, lang), value: studies.filter((s) => s.filled > 0).length },
      ]}
      open={open.map((l) => ({ href: `/study/${l.n}`, label: `${lesson} ${l.pos}` }))}
      userId={user.id}
      reflection={{ itemKey: STUDY_CHANGED_KEY, initial: reflection[0]?.body ?? '', hint: pick(F.changedHint, lang), placeholder: pick(F.placeholder, lang) }}
      more={[
        { href: '/study/notebook', title: pick(F.notebook, lang), body: pick(F.notebookBody, lang) },
        { href: '/course', title: pick(F.course, lang), body: withCounts(pick(F.courseBody, lang), lang) },
        { href: '/talk', title: pick(FINISH.talk, lang), body: pick({ en: 'Questions, doubts, or something you want to say out loud. A real person reads every message.', es: 'Preguntas, dudas o algo que quieres decir en voz alta. Una persona real lee cada mensaje.', pt: 'Perguntas, dúvidas ou algo que você quer dizer em voz alta. Uma pessoa real lê cada mensagem.' }, lang) },
      ]}
    />
  );
}
