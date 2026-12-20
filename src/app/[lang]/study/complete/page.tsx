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

/** Where finishing the last On Its Own Terms lesson lands. */
export default async function StudyCompletePage() {
  const user = await requireMember('/study/complete');
  const lang = await getLang();
  const db = await getDb();
  // On Its Own Terms only: the six kinds-of-writing courses are what comes next.
  const lessons = getLessons(lang).filter((l) => l.track === 'basics');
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
      open={open.map((l) => ({ href: `/study/${l.n}`, label: `${lesson} ${l.trackPos}` }))}
      userId={user.id}
      reflection={{ itemKey: STUDY_CHANGED_KEY, initial: reflection[0]?.body ?? '', hint: pick(F.changedHint, lang), placeholder: pick(F.placeholder, lang) }}
      more={[
        { href: '/study/notebook', title: pick(F.notebook, lang), body: pick(F.notebookBody, lang) },
        ...(open.length ? [] : [{ href: '/study#courses', title: pick({ en: 'Six courses to read with a group', es: 'Seis cursos para leer con un grupo', pt: 'Seis cursos para ler com um grupo' }, lang), body: pick({ en: 'Law, story, parables, poetry, prophecy and letters: the same four steps, one kind of writing at a time.', es: 'La ley, la historia, las parábolas, la poesía, la profecía y las cartas: los mismos cuatro pasos, un tipo de escrito a la vez.', pt: 'Lei, história, parábolas, poesia, profecia e cartas: os mesmos quatro passos, um tipo de texto por vez.' }, lang) }]),
        { href: '/course', title: pick(F.course, lang), body: withCounts(pick(F.courseBody, lang), lang) },
        { href: '/talk', title: pick(FINISH.talk, lang), body: pick({ en: 'Questions, doubts, or something you want to say out loud. A real person reads every message.', es: 'Preguntas, dudas o algo que quieres decir en voz alta. Una persona real lee cada mensaje.', pt: 'Perguntas, dúvidas ou algo que você quer dizer em voz alta. Uma pessoa real lê cada mensagem.' }, lang) },
      ]}
    />
  );
}
