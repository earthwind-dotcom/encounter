import type { Metadata } from 'next';
import Link from 'next/link';
import { getLang } from '@/lib/lang';
import { getSessions, UNITS } from '@/lib/content';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { pick, t, type Lang } from '@/lib/i18n';
import { Check, NotebookPen, Play, Users } from 'lucide-react';
import { IconTile, PageHeader, ProgressRing } from '@/components/ui';
import { JourneyTrack } from '@/components/lms/journey-track';
import { JoinPanel, LockMark } from '@/components/member-gate';
import { courseModules, sessionKey } from '@/lib/course-outline';
import { canOpen, withLocks } from '@/lib/access';
import { PhotoFrame } from '@/components/photo';
import { PHOTOS } from '@/lib/photos';
import { seo } from '@/lib/seo';

const SESSION = { en: 'Session', es: 'Sesión', pt: 'Sessão' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick({ en: 'The Course', es: 'El curso', pt: 'O curso' }, lang);
  const description = pick({ en: 'Thirteen sessions from first curiosity to following Jesus: the sources, the person, the claim, and the life.', es: 'Trece sesiones, de la primera curiosidad a seguir a Jesús: las fuentes, la persona, la afirmación y la vida.', pt: 'Treze sessões, da primeira curiosidade a seguir Jesus: as fontes, a pessoa, a afirmação e a vida.' }, lang);
  return { title, description, ...seo('/course', lang, { title, description }) };
}

const STATUS: Record<string, Record<Lang, string>> = {
  outline: { en: 'Outline', es: 'Esquema', pt: 'Esboço' },
  published: { en: '', es: '', pt: '' },
};

export default async function CoursePage() {
  const lang = await getLang();
  const sessions = getSessions(lang);
  const user = await getCurrentUser();
  const done = user ? await completedKeys(user.id) : new Set<string>();
  const completed = sessions.filter((s) => done.has(`course:${s.n}`)).length;

  const next = sessions.find((s) => !done.has(`course:${s.n}`)) ?? sessions[0];

  return (
    <div className="shell">
      <div className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
        <PageHeader
          kicker={t('navCourse', lang)}
          title={pick({ en: 'Trust the sources. Meet the person. Weigh the claim. Start the life.', es: 'Confía en las fuentes. Conoce a la persona. Sopesa la afirmación. Empieza la vida.', pt: 'Confie nas fontes. Conheça a pessoa. Pese a afirmação. Comece a vida.' }, lang)}
          dek={pick(
            {
              en: 'Thirteen sessions, each built around one honest question and one primary text, read directly. Real scholarship with its confidence labelled, a practice to try, questions to sit with, and a clear invitation. Work through it alone, with a friend, or in a group around a meal.',
              es: 'Trece sesiones, cada una construida alrededor de una pregunta honesta y un texto primario, leído directamente. Investigación real con su nivel de certeza indicado, una práctica, preguntas para quedarte con ellas y una invitación clara. Hazlo solo, con un amigo o en grupo alrededor de una comida.',
              pt: 'Treze sessões, cada uma construída em torno de uma pergunta honesta e um texto primário, lido diretamente. Pesquisa real com o grau de certeza indicado, uma prática, perguntas para pensar com calma e um convite claro. Faça sozinho, com um amigo ou em grupo ao redor de uma refeição.',
            },
            lang,
          )}
        />
        {next && (
          <Link href={`/course/${next.n}`} className="paper lift rise rise-2 flex items-center gap-5 rounded-surface p-5 text-[var(--ink)] lg:w-[360px]">
            {user ? <ProgressRing value={completed} total={sessions.length} size={84} /> : <IconTile className="!h-14 !w-14 !rounded-control"><Play size={22} /></IconTile>}
            <span className="min-w-0">
              <span className="kicker kicker-accent">
                {user && completed > 0 ? pick({ en: 'Continue', es: 'Continúa', pt: 'Continue' }, lang) : pick({ en: 'Begin', es: 'Empieza', pt: 'Comece' }, lang)}
              </span>
              <span className="mt-1 block text-body font-medium leading-snug">{pick(SESSION, lang)} {next.n}: {next.title}</span>
            </span>
          </Link>
        )}
      </div>

      <PhotoFrame photo={PHOTOS.course} lang={lang} position="50% 55%" className="rise rise-3 mt-12 h-[260px] !rounded-surface sm:h-[380px]" sizes="(min-width: 1280px) 1200px, 100vw" />
      <section className="glass-strong rise rise-3 relative z-[3] mx-2 -mt-24 !rounded-surface p-6 sm:mx-8 sm:-mt-28 sm:p-8" aria-labelledby="journey-h">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="kicker kicker-accent">{pick({ en: 'The sessions', es: 'Las sesiones', pt: 'As sessões' }, lang)}</p>
            <h2 id="journey-h" className="mt-1.5 text-title font-medium leading-tight">
              {user
                ? completed === sessions.length
                  ? pick({ en: 'Every session done.', es: 'Todas las sesiones hechas.', pt: 'Todas as sessões feitas.' }, lang)
                  : `${completed} ${pick({ en: 'of', es: 'de', pt: 'de' }, lang)} ${sessions.length} ${pick({ en: 'sessions done', es: 'sesiones hechas', pt: 'sessões feitas' }, lang)}`
                : pick({ en: 'Thirteen sessions in four parts', es: 'Trece sesiones en cuatro partes', pt: 'Treze sessões em quatro partes' }, lang)}
            </h2>
          </div>
          {user && (
            <p className="sans m-0 flex items-center gap-4 text-micro text-[var(--faint)]">
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--ok)]" /> {pick({ en: 'Done', es: 'Hecha', pt: 'Feita' }, lang)}</span>
              <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" /> {pick({ en: 'Up next', es: 'Lo siguiente', pt: 'A seguir' }, lang)}</span>
            </p>
          )}
        </div>
        <JourneyTrack modules={withLocks(courseModules(lang, done, sessions), !!user)} nextId={next ? sessionKey(next.n) : undefined} label={pick({ en: 'Course map', es: 'Mapa del curso', pt: 'Mapa do curso' }, lang)} lockedLabel={t('freeAccount', lang)} lang={lang} />
      </section>

      {!user && (
        <JoinPanel
          lang={lang}
          next="/course/2"
          className="mt-8"
          title={pick({ en: 'The course is free. You just need an account.', es: 'El curso es gratis. Solo necesitas una cuenta.', pt: 'O curso é grátis. Você só precisa de uma conta.' }, lang)}
          body={pick({ en: 'Session 1 is open to anyone, so start there. A free account opens the other twelve and the full Library, and keeps your place and private notes. No mailing list.', es: 'La sesión 1 está abierta para todos, así que empieza ahí. Una cuenta gratis abre las otras doce y la biblioteca completa, y guarda dónde vas y tus notas privadas. Sin listas de correo.', pt: 'A sessão 1 é aberta a todos, então comece por ela. Uma conta grátis abre as outras doze e a biblioteca completa, e guarda onde você está e suas notas privadas. Sem lista de e-mails.' }, lang)}
        />
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          {(Object.keys(UNITS) as (keyof typeof UNITS)[]).map((u) => {
            const list = sessions.filter((s) => s.unit === u);
            const unitDone = list.filter((s) => done.has(`course:${s.n}`)).length;
            return (
              <section key={u} className="border-t border-[var(--rule-strong)] pb-4 pt-7" aria-labelledby={`unit-${u}`}>
                <header className="flex flex-wrap items-start gap-4">
                  <span className="sans grid h-12 w-12 shrink-0 place-items-center rounded-control bg-gradient-to-br from-[var(--accent)] to-[var(--gold)] text-body font-semibold text-[var(--on-accent)] shadow-[0_8px_20px_-8px_var(--accent-glow)]">{u}</span>
                  <div className="min-w-0 flex-1">
                    <p className="sans text-micro font-medium text-[var(--faint)]">{pick({ en: 'Part', es: 'Parte', pt: 'Parte' }, lang)} {u} · {list.length} {pick({ en: 'sessions', es: 'sesiones', pt: 'sessões' }, lang)}</p>
                    <h2 id={`unit-${u}`} className="mt-0.5 text-title font-medium leading-tight">{pick(UNITS[u], lang)}</h2>
                    <p className="text-ui italic text-[var(--ink-soft)]">{pick(UNITS[u].q, lang)}</p>
                  </div>
                  {user && <span className={`pill ${unitDone === list.length ? 'pill-ok' : ''}`}>{unitDone} / {list.length}</span>}
                </header>
                <ol className="relative mt-5 list-none p-0">
                  {list.map((s, i) => {
                    const isDone = done.has(`course:${s.n}`);
                    return (
                      <li key={s.n} className="relative">
                        {i < list.length - 1 && <span aria-hidden="true" className="absolute left-[27px] top-12 bottom-[-6px] w-px bg-[var(--rule-strong)]" />}
                        <Link href={`/course/${s.n}`} className="group grid grid-cols-[56px_1fr_auto] items-start gap-3 rounded-control py-3 pr-3 text-[var(--ink)] transition-colors hover:bg-[var(--glass-inner-hover)]">
                          <span className={`sans relative z-[1] mx-auto mt-0.5 grid h-9 w-9 place-items-center rounded-full border text-micro font-semibold ${isDone ? 'border-transparent bg-[var(--ok)] text-[var(--paper)]' : 'border-[var(--rule-strong)] bg-[var(--glass-strong)] text-[var(--accent)] group-hover:border-[var(--accent)]'}`}>
                            {isDone ? <Check size={16} /> : String(s.n).padStart(2, '0')}
                          </span>
                          <span className="min-w-0">
                            <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent)]">{s.title}</span>
                            <span className="mt-0.5 block text-ui italic leading-snug text-[var(--ink-soft)]">{s.question}</span>
                            <span className="sans mt-1 block text-small text-[var(--faint)]">{s.minutes} {pick({ en: 'min read', es: 'min de lectura', pt: 'min de leitura' }, lang)}{s.practice ? ` · ${pick({ en: 'a week to try it', es: 'una semana para practicarla', pt: 'uma semana para praticar' }, lang)}` : ''}</span>
                          </span>
                          <span className="flex items-center gap-2 pt-1">
                            {STATUS[s.status]?.[lang] && !isDone ? <span className="pill">{STATUS[s.status][lang]}</span> : null}
                            {!canOpen(`/course/${s.n}`, !!user) ? <LockMark label={t('freeAccountNeeded', lang)} /> : !user && <span className="pill pill-accent">{pick({ en: 'Open', es: 'Abierta', pt: 'Aberta' }, lang)}</span>}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <p className="paper sans flex items-start gap-3 p-5 text-ui leading-snug text-[var(--ink-soft)]">
            <Users size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
            <span>
              {pick({ en: 'Want to do this with a group?', es: '¿Quieres hacerlo con un grupo?', pt: 'Quer fazer isso com um grupo?' }, lang)}{' '}
              <Link href="/talk" className="font-medium">{pick({ en: 'Ask us.', es: 'Pregúntanos.', pt: 'Pergunte-nos.' }, lang)}</Link>
            </span>
          </p>
          <Link href="/study" className="paper lift block rounded-surface p-5 text-[var(--ink)]">
            <p className="kicker kicker-accent flex items-center gap-2"><NotebookPen size={13} /> {t('navStudy', lang)}</p>
            <p className="mt-2 text-body font-medium leading-snug">{pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang)}</p>
            <p className="sans mt-1 text-small leading-snug text-[var(--ink-soft)]">{pick({ en: 'Fourteen lessons on reading any passage carefully, with a notebook for your own study.', es: 'Catorce lecciones para leer con cuidado cualquier pasaje, con un cuaderno para tu propio estudio.', pt: 'Catorze lições para ler com cuidado qualquer passagem, com um caderno para seu estudo.' }, lang)}</p>
          </Link>
        </aside>
      </div>
    </div>
  );
}
