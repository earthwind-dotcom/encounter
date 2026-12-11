import type { Metadata } from 'next';
import { getLang } from '@/lib/lang';
import { getSessions } from '@/lib/content';
import { requireMember } from '@/lib/session';
import { getDb } from '@/lib/db';
import { completedKeys } from '@/lib/learner';
import { pick, t } from '@/lib/i18n';
import { PHOTOS } from '@/lib/photos';
import { COURSE_CHANGED_KEY, COURSE_FINISH as F, FINISH, firstImpression } from '@/lib/finish';
import { withCounts } from '@/lib/counts';
import { FinishPage } from '@/components/finish-page';
import { courseHref, courseKey, coursePrefix } from '@/lib/courses';
import { notesWithPrefix, practiceDayCount } from '@/lib/repo';

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: `${withCounts(pick(F.title, lang), lang)} · ${t('navCourse', lang)}`, robots: { index: false, follow: true } };
}

/**
 * Where finishing Session 13 lands: the course's milestone page. Counts only finished sessions,
 * the member's own notes and practice days (ROADMAP P3), and reads back their first impression.
 */
export default async function CourseCompletePage() {
  const user = await requireMember('/course/complete');
  const lang = await getLang();
  const db = await getDb();
  const sessions = getSessions(lang);
  const prefix = coursePrefix('course');
  const [done, notes, practiceDays] = await Promise.all([completedKeys(user.id), notesWithPrefix(db, user.id, prefix), practiceDayCount(db, user.id, prefix)]);
  const byKey = Object.fromEntries(notes.map((n) => [n.item_key, n.body]));
  const walked = sessions.filter((s) => done.has(courseKey('course', s.n)));
  const open = sessions.filter((s) => !done.has(courseKey('course', s.n)));
  // The reflection on this page isn't one of "the notes you wrote" along the way.
  const written = notes.filter((n) => n.item_key !== COURSE_CHANGED_KEY && n.body.trim()).length;
  const then = firstImpression(byKey);
  const session = t('session', lang);

  return (
    <FinishPage
      lang={lang}
      kicker={pick(F.kicker, lang)}
      title={withCounts(pick(open.length ? F.titlePartial : F.title, lang), lang)}
      dek={pick(F.dek, lang)}
      photo={PHOTOS.course}
      of={pick(F.of, lang)}
      stats={[
        { label: pick(F.walked, lang), value: walked.length, total: sessions.length },
        { label: pick(F.notes, lang), value: written },
        { label: pick(F.practice, lang), value: practiceDays },
      ]}
      open={open.map((s) => ({ href: courseHref('course', s.n), label: `${session} ${s.n}` }))}
      userId={user.id}
      reflection={{ itemKey: COURSE_CHANGED_KEY, initial: byKey[COURSE_CHANGED_KEY] ?? '', hint: pick(F.changedHint, lang), placeholder: pick(F.placeholder, lang) }}
      then={then ? { kicker: pick(F.firstKicker, lang), text: then } : undefined}
      more={[
        { href: '/study', title: pick(F.study, lang), body: pick(F.studyBody, lang) },
        { href: '/talk?topic=church', title: pick(FINISH.group, lang), body: pick({ en: 'Groups meet weekly, often over a meal. Ask us about one near you.', es: 'Los grupos se reúnen cada semana, muchas veces alrededor de una comida. Pregúntanos por uno cerca de ti.', pt: 'Os grupos se reúnem toda semana, muitas vezes ao redor de uma refeição. Pergunte-nos sobre um perto de você.' }, lang) },
        { href: '/talk', title: pick(FINISH.talk, lang), body: pick({ en: 'Questions, doubts, or something you want to say out loud. A real person reads every message.', es: 'Preguntas, dudas o algo que quieres decir en voz alta. Una persona real lee cada mensaje.', pt: 'Perguntas, dúvidas ou algo que você quer dizer em voz alta. Uma pessoa real lê cada mensagem.' }, lang) },
      ]}
    />
  );
}
