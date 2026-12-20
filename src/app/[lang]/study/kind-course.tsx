import type { Metadata } from 'next';
import { getDb } from '@/lib/db';
import { openGroups } from '@/lib/cohorts';
import { openCourses } from '@/lib/course-access';
import { kindCourse } from '@/lib/group-course';
import { getLang } from '@/lib/lang';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { getLessons, lessonKey, MOVES, STUDY_PARTS, isWholeStepPart } from '@/lib/study';
import { pick, t } from '@/lib/i18n';
import { canOpen } from '@/lib/access';
import { nextBasics, TRACK_META, KIND_TRACKS, type KindTrack } from '@/lib/study-tracks';
import { CoursePath, PathHero, PathSummary, type PathPart } from '@/components/path/course-path';
import { CourseShelf } from '@/components/path/course-shelf';
import { CourseSyllabus } from '@/components/path/syllabus';
import { CourseLock } from '@/components/course-lock';
import { JoinPanel } from '@/components/member-gate';
import { PHOTOS, type Photo } from '@/lib/photos';
import { STUDY_COPY as C } from './copy';
import { breadcrumbLd, courseLd, ldGraph, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';

/** Each course's hero photo, from the site's licensed set (src/lib/photos.ts). */
const PHOTO: Record<KindTrack, Photo | undefined> = {
  law: PHOTOS.questionsPage,
  story: PHOTOS.invite,
  parable: PHOTOS.study,
  poetry: PHOTOS.course,
  prophecy: PHOTOS.about,
  letter: PHOTOS.hero,
};

/** What each course is about, in a sentence or two. */
const DEK: Record<KindTrack, Record<'en' | 'es' | 'pt', string>> = {
  law: {
    en: 'Israel’s laws begin with a rescue: “I am the Lord your God, who brought you out of Egypt.” Read them as the shape of a freed people’s life, in their own world, and find the value under each rule.',
    es: 'Las leyes de Israel empiezan con un rescate: «Yo soy el Señor tu Dios, que te sacó de Egipto». Léelas como la forma de vida de un pueblo liberado, en su propio mundo, y encuentra el valor debajo de cada regla.',
    pt: 'As leis de Israel começam com um resgate: “Eu sou o Senhor teu Deus, que te tirou do Egito”. Leia-as como a forma de vida de um povo libertado, no mundo delas, e encontre o valor por baixo de cada regra.',
  },
  story: {
    en: 'Biblical narrators rarely tell you what to think. They show you, in what people say and do, and in what the story leaves out. Learn to hear a quiet voice.',
    es: 'Los narradores bíblicos casi nunca te dicen qué pensar. Te lo muestran, en lo que la gente dice y hace, y en lo que la historia calla. Aprende a oír una voz callada.',
    pt: 'Os narradores bíblicos quase nunca dizem o que pensar. Eles mostram, no que as pessoas dizem e fazem, e no que a história deixa de fora. Aprenda a ouvir uma voz silenciosa.',
  },
  parable: {
    en: 'Jesus told short stories to particular people, and they usually land one sharp point. Find who it was told to, and you find what it does.',
    es: 'Jesús contó historias cortas a gente concreta, y casi siempre clavan un solo punto. Averigua a quién se la contó y sabrás lo que hace.',
    pt: 'Jesus contou histórias curtas para pessoas concretas, e quase sempre elas acertam um único ponto. Descubra para quem foi contada e você descobre o que ela faz.',
  },
  poetry: {
    en: 'Hebrew poetry rhymes ideas, not sounds: one line echoes, sharpens or answers the one before. Read the psalms slowly enough to hear them, and pray them.',
    es: 'La poesía hebrea rima ideas, no sonidos: un verso hace eco, afina o responde al anterior. Lee los salmos tan despacio que los puedas oír, y óralos.',
    pt: 'A poesia hebraica rima ideias, não sons: um verso ecoa, afia ou responde ao anterior. Leia os salmos devagar o bastante para ouvi-los, e ore com eles.',
  },
  prophecy: {
    en: 'The prophets are forth-tellers before they are fore-tellers: they warn a people in their own time. Apocalyptic visions give the suffering a picture of who really rules.',
    es: 'Los profetas proclaman antes de predecir: advierten a un pueblo en su propio tiempo. Las visiones apocalípticas les dan a los que sufren una imagen de quién gobierna de verdad.',
    pt: 'Os profetas proclamam antes de predizer: advertem um povo no seu próprio tempo. As visões apocalípticas dão a quem sofre uma imagem de quem governa de verdade.',
  },
  letter: {
    en: 'The letters are someone else’s mail, answering questions we only hear one side of. Find the city behind the mail and the argument around your passage.',
    es: 'Las cartas son correo ajeno, que responde a preguntas de las que solo oímos una parte. Encuentra la ciudad detrás del correo y el argumento alrededor de tu pasaje.',
    pt: 'As cartas são correspondência alheia, respondendo a perguntas das quais só ouvimos um lado. Encontre a cidade por trás da carta e o argumento em volta da sua passagem.',
  },
};

export async function kindCourseMetadata(track: KindTrack): Promise<Metadata> {
  const lang = await getLang();
  const meta = TRACK_META[track];
  const title = `${pick(meta.name, lang)} · ${pick(meta.kicker, lang)}`;
  const description = pick(DEK[track], lang);
  return { title, description, ...seo(meta.path, lang, { title, description }) };
}

export async function KindCoursePage({ track }: { track: KindTrack }) {
  const lang = await getLang();
  const meta = TRACK_META[track];
  const name = pick(meta.name, lang);
  const every = getLessons(lang);
  const lessons = every.filter((l) => l.track === track);
  const user = await getCurrentUser();
  const done = user ? await completedKeys(user.id) : new Set<string>();
  // Only a member's page opens the database: a visitor's copy is prerendered (src/lib/db.ts assertNotBuilding).
  const db = user ? await getDb() : null;
  const open = await openCourses(db, user, done, every);
  const locked = !!user && !open.has(track);
  const groups = locked && db ? await openGroups(db, kindCourse(track)) : [];
  const basics = every.filter((l) => l.track === 'basics');
  const basicsNext = nextBasics(every, done);
  const completed = lessons.filter((l) => done.has(lessonKey(l.n))).length;
  const firstOpen = lessons.find((l) => !done.has(lessonKey(l.n)))?.n;

  const parts: PathPart[] = [
    {
      id: track,
      badge: String(KIND_TRACKS.indexOf(track) + 1),
      title: pick(meta.kicker, lang),
      question: pick(STUDY_PARTS[track].q, lang),
      stops: lessons.map((l) => ({
        n: l.n,
        num: l.trackPos,
        href: `/study/${l.n}`,
        title: l.title,
        question: l.question,
        state: done.has(lessonKey(l.n)) ? ('done' as const) : user && !locked && l.n === firstOpen ? ('here' as const) : ('ahead' as const),
        locked: locked || !canOpen(`/study/${l.n}`, !!user),
        inEnglish: lang !== 'en' && !l.translated ? t('inEnglish', lang) : undefined,
        tag: l.move ? `${pick(C.step, lang)} ${MOVES.indexOf(l.move) + 1} · ${pick(STUDY_PARTS[l.move], lang)}` : isWholeStepPart(l.part) ? pick(C.allSteps, lang) : undefined,
        time: `${l.minutes} ${pick(C.minRead, lang)}`,
        practice: l.step ? { label: pick({ en: 'Your notebook step', es: 'Tu paso en el cuaderno', pt: 'Seu passo no caderno' }, lang), text: l.doTime ? `${l.step} · ${l.doTime}` : l.step, href: user && !locked ? '/study/notebook' : undefined, linkLabel: pick(C.yourNotebook, lang), icon: 'notebook' as const } : undefined,
      })),
    },
  ];

  const shelf = KIND_TRACKS.map((k) => {
    const ls = every.filter((l) => l.track === k);
    return { track: k, question: pick(STUDY_PARTS[k].q, lang), lessons: ls.length, done: ls.filter((l) => done.has(lessonKey(l.n))).length };
  });

  const ld = ldGraph(
    courseLd({ path: meta.path, name: `Encounter: ${name}`, description: pick(DEK[track], lang), lang, parts: lessons.map((l) => ({ name: `${pick(C.lesson, lang)} ${l.trackPos}: ${l.title}`, path: `/study/${l.n}`, minutes: l.minutes })) }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: pick(TRACK_META.basics.name, lang), path: '/study' }, { name, path: meta.path }], lang),
  );
  const count = lessons.length;

  return (
    <div className="shell pb-16">
      <JsonLd data={ld} />
      <PathHero
        kicker={`${pick(meta.kicker, lang)} · ${pick({ en: `A ${count}-lesson course`, es: `Un curso de ${count} lecciones`, pt: `Um curso de ${count} lições` }, lang)}`}
        title={name}
        dek={pick(DEK[track], lang)}
        dekShort={pick(STUDY_PARTS[track].q, lang)}
        photo={PHOTO[track]}
        position="50% 60%"
        lang={lang}
        summary={
          <PathSummary
            member={!!user}
            done={completed}
            total={count}
            progressLabel={`${completed} ${pick(C.of, lang)} ${count} ${pick(C.lessons, lang)} ${pick(C.done, lang)}`}
            facts={
              user
                ? [pick({ en: 'The same four steps, on this kind of writing', es: 'Los mismos cuatro pasos, en este tipo de escrito', pt: 'Os mesmos quatro passos, neste tipo de texto' }, lang)]
                : [`${count} ${pick(C.lessons, lang)}`, pick({ en: 'Read with a group', es: 'Se lee con un grupo', pt: 'Lido com um grupo' }, lang), pick({ en: 'Free', es: 'Gratis', pt: 'Grátis' }, lang)]
            }
          />
        }
      />

      <div className="mt-8 grid gap-8 sm:mt-10">
        {locked && (
          <CourseLock
            lang={lang}
            track={track}
            groups={groups}
            returnTo={meta.path}
            doneN={basics.filter((l) => done.has(lessonKey(l.n))).length}
            total={basics.length}
            next={basicsNext && { href: `/study/${basicsNext.n}`, label: `${pick(C.lesson, lang)} ${basicsNext.trackPos}: ${basicsNext.title}` }}
          />
        )}
        {!user && (
          <JoinPanel
            lang={lang}
            next="/study/1"
            className="!p-5 sm:!p-6"
            title={pick({ en: 'Start with On Its Own Terms', es: 'Empieza con En sus propios términos', pt: 'Comece com Nos termos dela' }, lang)}
            body={pick({ en: `${name} walks the four steps of On Its Own Terms through one kind of writing, and it is read with a group. Finish that course first, then join one, or come in with a code from a leader. A free account keeps your place and your notebook, private to you. No mailing list.`, es: `${name} recorre los cuatro pasos de En sus propios términos en un tipo de escrito, y se lee con un grupo. Termina primero ese curso y luego únete a uno, o entra con un código de quien dirige. Una cuenta gratis guarda dónde vas y tu cuaderno, privado. Sin listas de correo.`, pt: `${name} percorre os quatro passos de Nos termos dela num tipo de texto, e é lido com um grupo. Termine primeiro esse curso e depois entre num grupo, ou venha com um código de quem conduz. Uma conta grátis guarda onde você está e seu caderno, privado. Sem lista de e-mails.` }, lang)}
          />
        )}
        <CoursePath
          kind="study"
          parts={parts}
          member={!!user}
          lang={lang}
          label={pick({ en: `${name}, lesson by lesson`, es: `${name}, lección por lección`, pt: `${name}, lição por lição` }, lang)}
          finish={{
            href: `${meta.path}#finished`,
            title: pick({ en: 'Then the next kind of writing', es: 'Luego el siguiente tipo de escrito', pt: 'Depois o próximo tipo de texto' }, lang),
            body: pick({ en: 'Each course stands on its own. Take them in any order.', es: 'Cada curso se sostiene solo. Tómalos en el orden que quieras.', pt: 'Cada curso se sustenta sozinho. Faça-os na ordem que quiser.' }, lang),
          }}
        />
      </div>

      <CourseSyllabus track={track} lang={lang} />

      <div id="finished" className="scroll-mt-24">
        <CourseShelf
          lang={lang}
          courses={shelf}
          open={open}
          member={!!user}
          current={track}
          headingId="more-h"
          title={pick({ en: 'The other kinds of writing', es: 'Los otros tipos de escrito', pt: 'Os outros tipos de texto' }, lang)}
          dek={pick({ en: 'Every course walks the same four steps on a different kind of writing. Take them in any order.', es: 'Cada curso recorre los mismos cuatro pasos en un tipo de escrito distinto. Tómalos en el orden que quieras.', pt: 'Cada curso percorre os mesmos quatro passos num tipo de texto diferente. Faça-os na ordem que quiser.' }, lang)}
        />
      </div>
    </div>
  );
}
