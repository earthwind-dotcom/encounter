import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { BookCheck, BookOpen, CircleCheckBig, Eye, ScrollText, ShieldCheck, Sprout } from 'lucide-react';
import { requireFacilitator } from '@/lib/session';
import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { getQuestions, getSessions } from '@/lib/content';
import { rate, SMALL_CELL } from '@/lib/measures';
import { measuresSummary } from '@/lib/measures-server';
import { PageHeader, Stat } from '@/components/ui';
import { Meter, ShareBar, WeekBars, WeekLines } from '@/components/measures-charts';
import { lhref } from '@/lib/lang-url';

type L = Record<Lang, string>;
const C = {
  title: { en: 'Honest measures', es: 'Medidas honestas', pt: 'Medidas honestas' },
  admin: { en: 'Admin only', es: 'Solo administradores', pt: 'Só administradores' },
  desk: { en: 'Facilitator desk', es: 'Panel del facilitador', pt: 'Painel do facilitador' },
  dek: {
    en: 'Anonymous daily counts of pages read and steps finished, for the last eight weeks. Nobody can be picked out of these numbers, and nothing here counts faith.',
    es: 'Conteos diarios anónimos de páginas leídas y pasos terminados, de las últimas ocho semanas. Nadie puede ser identificado en estos números, y nada aquí cuenta la fe.',
    pt: 'Contagens diárias anônimas de páginas lidas e passos concluídos, das últimas oito semanas. Ninguém pode ser identificado nestes números, e nada aqui conta a fé.',
  },
  never: { en: 'What is never counted', es: 'Lo que nunca se cuenta', pt: 'O que nunca é contado' },
  neverP: {
    en: 'No answer to the stage question, no yes or no to the invitation, no Talk topics, no notes, and nothing tied to a person, an address or a device. Each number is a daily tally per page and language, nothing more.',
    es: 'Ninguna respuesta a la pregunta de la etapa, ningún sí o no a la invitación, ningún tema de Habla, ninguna nota, y nada ligado a una persona, una dirección o un dispositivo. Cada número es un conteo diario por página e idioma, nada más.',
    pt: 'Nenhuma resposta à pergunta da etapa, nenhum sim ou não ao convite, nenhum assunto das Conversas, nenhuma anotação, e nada ligado a uma pessoa, um endereço ou um aparelho. Cada número é uma contagem diária por página e idioma, nada mais.',
  },
  thisWeek: { en: 'This week', es: 'Esta semana', pt: 'Esta semana' },
  views: { en: 'Pages opened', es: 'Páginas abiertas', pt: 'Páginas abertas' },
  started: { en: 'Sessions started', es: 'Sesiones empezadas', pt: 'Sessões começadas' },
  sessionsDone: { en: 'Sessions done', es: 'Sesiones hechas', pt: 'Sessões feitas' },
  lessonsDone: { en: 'Lessons done', es: 'Lecciones hechas', pt: 'Lições feitas' },
  checkins: { en: 'Practice check-ins', es: 'Prácticas registradas', pt: 'Práticas registradas' },
  readEnd: { en: 'Read to the end', es: 'Leídas hasta el final', pt: 'Lidas até o fim' },
  vsLast: { en: '{n} last week', es: '{n} la semana pasada', pt: '{n} na semana passada' },
  weekly: { en: 'Week by week', es: 'Semana a semana', pt: 'Semana a semana' },
  viewsWeekly: { en: 'Pages opened, per week', es: 'Páginas abiertas, por semana', pt: 'Páginas abertas, por semana' },
  doneWeekly: { en: 'Finished, per week', es: 'Terminadas, por semana', pt: 'Concluídas, por semana' },
  sessions: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  lessons: { en: 'lessons', es: 'lecciones', pt: 'lições' },
  funnel: { en: 'The course, session by session', es: 'El curso, sesión por sesión', pt: 'O curso, sessão por sessão' },
  funnelP: {
    en: 'Over eight weeks: how often each session was opened, started by someone who could read it, read to the end, and marked done.',
    es: 'En ocho semanas: cuántas veces se abrió cada sesión, la empezó alguien que podía leerla, se leyó hasta el final y se marcó como hecha.',
    pt: 'Em oito semanas: quantas vezes cada sessão foi aberta, começada por alguém que podia lê-la, lida até o fim e marcada como feita.',
  },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  opened: { en: 'Opened', es: 'Abierta', pt: 'Aberta' },
  start: { en: 'Started', es: 'Empezada', pt: 'Começada' },
  end: { en: 'To the end', es: 'Hasta el final', pt: 'Até o fim' },
  done: { en: 'Done', es: 'Hecha', pt: 'Feita' },
  hq: { en: 'Hard Questions read to the end', es: 'Preguntas difíciles leídas hasta el final', pt: 'Perguntas difíceis lidas até o fim' },
  hqP: {
    en: 'Share of visits that reached the end of the answer. Under {n} visits, the rate is left out.',
    es: 'Porcentaje de visitas que llegaron al final de la respuesta. Con menos de {n} visitas, no se muestra el porcentaje.',
    pt: 'Parcela das visitas que chegaram ao fim da resposta. Com menos de {n} visitas, a taxa não é mostrada.',
  },
  question: { en: 'Question', es: 'Pregunta', pt: 'Pergunta' },
  visits: { en: 'Visits', es: 'Visitas', pt: 'Visitas' },
  rate: { en: 'To the end', es: 'Hasta el final', pt: 'Até o fim' },
  tooFew: { en: 'too few', es: 'muy pocas', pt: 'poucas' },
  langs: { en: 'Reading language', es: 'Idioma de lectura', pt: 'Idioma de leitura' },
  langsP: { en: 'Pages opened in each language, over eight weeks.', es: 'Páginas abiertas en cada idioma, en ocho semanas.', pt: 'Páginas abertas em cada idioma, em oito semanas.' },
  empty: {
    en: 'Nothing counted yet. Numbers appear here the day after people start reading.',
    es: 'Todavía no hay conteos. Los números aparecen aquí cuando la gente empieza a leer.',
    pt: 'Ainda não há contagens. Os números aparecem aqui quando as pessoas começam a ler.',
  },
  summaryBars: { en: 'Pages opened per week: {list}', es: 'Páginas abiertas por semana: {list}', pt: 'Páginas abertas por semana: {list}' },
  summaryLines: { en: 'Sessions and lessons done per week: {list}', es: 'Sesiones y lecciones hechas por semana: {list}', pt: 'Sessões e lições feitas por semana: {list}' },
} satisfies Record<string, L>;

const LANG_NAME: Record<Lang, L> = {
  en: { en: 'English', es: 'Inglés', pt: 'Inglês' },
  es: { en: 'Spanish', es: 'Español', pt: 'Espanhol' },
  pt: { en: 'Portuguese', es: 'Portugués', pt: 'Português' },
};
const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(C.title, await getLang()), robots: { index: false, follow: false } };
}

export default async function Measures() {
  const me = await requireFacilitator();
  // Admins only: even anonymous counts stay with the people responsible for the site.
  if (me.role !== 'admin') redirect('/facilitate');
  const lang = await getLang();
  const c = (k: keyof typeof C) => pick(C[k], lang);
  const nf = (n: number) => n.toLocaleString(LOCALE[lang]);
  const m = await measuresSummary(await getDb());
  const wk = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(LOCALE[lang], { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const labels = m.weeks.map(wk);
  const last = m.weeks.length - 1;
  const tile = (e: keyof typeof m.weekly) => ({ now: m.weekly[e][last], prev: m.weekly[e][last - 1] ?? 0 });
  const empty = Object.values(m.weekly).every((v) => v.every((x) => x === 0));

  const sessions = getSessions(lang);
  const questions = new Map(getQuestions(lang).map((q) => [q.slug, q.title]));
  const funnel = sessions.map((s) => m.funnel.find((f) => f.n === s.n) ?? { n: s.n, views: 0, started: 0, end: 0, done: 0 });
  const funnelMax = Math.max(1, ...funnel.map((f) => Math.max(f.views, f.started)));
  const hq = [...questions.keys()].map((slug) => m.questions.find((q) => q.slug === slug) ?? { slug, views: 0, end: 0 }).sort((a, b) => b.views - a.views || a.slug.localeCompare(b.slug));

  const tiles: { k: keyof typeof m.weekly; label: keyof typeof C; icon: React.ReactNode }[] = [
    { k: 'page_view', label: 'views', icon: <Eye size={19} /> },
    { k: 'session_started', label: 'started', icon: <BookOpen size={19} /> },
    { k: 'session_done', label: 'sessionsDone', icon: <CircleCheckBig size={19} /> },
    { k: 'lesson_done', label: 'lessonsDone', icon: <BookCheck size={19} /> },
    { k: 'read_to_end', label: 'readEnd', icon: <ScrollText size={19} /> },
    { k: 'practice_checkin', label: 'checkins', icon: <Sprout size={19} /> },
  ];

  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: c('desk') }} kicker={c('admin')} title={c('title')} dek={c('dek')} />

      <aside className="paper rise rise-1 mt-8 flex items-start gap-4 p-5 sm:p-6" aria-labelledby="never-h">
        <ShieldCheck size={20} className="mt-0.5 shrink-0 text-[var(--ok)]" aria-hidden="true" />
        <div>
          <h2 id="never-h" className="kicker">{c('never')}</h2>
          <p className="sans mt-1.5 max-w-[72ch] text-small leading-relaxed text-[var(--ink-soft)]">{c('neverP')}</p>
        </div>
      </aside>

      {empty && <p className="sans mt-6 text-small text-[var(--ink-soft)]" data-measures-empty>{c('empty')}</p>}

      <section className="mt-10" aria-labelledby="week-h">
        <h2 id="week-h" className="kicker kicker-accent">{c('thisWeek')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-measure-tiles>
          {tiles.map((t) => {
            const v = tile(t.k);
            return <Stat key={t.k} label={c(t.label)} value={nf(v.now)} hint={c('vsLast').replace('{n}', nf(v.prev))} icon={t.icon} />;
          })}
        </div>
      </section>

      <section className="mt-12" aria-labelledby="weekly-h">
        <h2 id="weekly-h" className="text-title font-medium leading-tight">{c('weekly')}</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="paper min-w-0 p-5 sm:p-6">
            <WeekBars
              values={m.weekly.page_view}
              labels={labels}
              caption={c('viewsWeekly')}
              summary={c('summaryBars').replace('{list}', m.weekly.page_view.map((v, i) => `${labels[i]} ${nf(v)}`).join(', '))}
            />
          </div>
          <div className="paper min-w-0 p-5 sm:p-6">
            <WeekLines
              series={[
                { name: c('sessions'), values: m.weekly.session_done, tone: 'accent' },
                { name: c('lessons'), values: m.weekly.lesson_done, tone: 'ok' },
              ]}
              labels={labels}
              caption={c('doneWeekly')}
              summary={c('summaryLines').replace('{list}', labels.map((l, i) => `${l} ${nf(m.weekly.session_done[i])}/${nf(m.weekly.lesson_done[i])}`).join(', '))}
            />
          </div>
        </div>
      </section>

      <section className="mt-12" aria-labelledby="funnel-h">
        <h2 id="funnel-h" className="text-title font-medium leading-tight">{c('funnel')}</h2>
        <p className="sans mt-1.5 max-w-[70ch] text-small leading-relaxed text-[var(--ink-soft)]">{c('funnelP')}</p>
        {/* Scrolls sideways on a narrow phone, so it takes keyboard focus (axe scrollable-region-focusable). */}
        <div className="paper mt-4 overflow-x-auto p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:p-4" tabIndex={0} role="region" aria-labelledby="funnel-h">
          <table className="sans w-full border-collapse text-small" data-measure-funnel>
            <thead>
              <tr className="text-left text-micro text-[var(--faint)]">
                <th scope="col" className="px-3 py-2 font-medium">{c('session')}</th>
                <th scope="col" className="hidden w-[38%] px-3 py-2 font-medium sm:table-cell"><span className="sr-only">{c('start')} / {c('done')}</span></th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{c('opened')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{c('start')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{c('end')}</th>
                <th scope="col" className="px-2 py-2 text-right font-medium">{c('done')}</th>
              </tr>
            </thead>
            <tbody>
              {funnel.map((f) => {
                const s = sessions.find((x) => x.n === f.n)!;
                return (
                  <tr key={f.n} className="border-t border-[var(--rule)]">
                    <th scope="row" className="max-w-[8.5rem] px-3 py-2.5 text-left font-normal sm:max-w-[16rem]">
                      <span className="block truncate sm:whitespace-normal" title={s.title}>
                        <span className="font-semibold tabular-nums text-[var(--accent-ink)]">{f.n}</span> <span className="text-[var(--ink-soft)]">{s.title}</span>
                      </span>
                    </th>
                    <td className="hidden px-3 sm:table-cell"><Meter value={f.done} behind={f.started} max={funnelMax} /></td>
                    <td className="px-2 text-right tabular-nums text-[var(--ink-soft)]">{nf(f.views)}</td>
                    <td className="px-2 text-right tabular-nums">{nf(f.started)}</td>
                    <td className="px-2 text-right tabular-nums">{nf(f.end)}</td>
                    <td className="px-2 text-right font-semibold tabular-nums">{nf(f.done)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="mt-12 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <section aria-labelledby="hq-h" className="min-w-0">
          <h2 id="hq-h" className="text-title font-medium leading-tight">{c('hq')}</h2>
          <p className="sans mt-1.5 text-small leading-relaxed text-[var(--ink-soft)]">{c('hqP').replace('{n}', String(SMALL_CELL))}</p>
          <div className="paper mt-4 overflow-x-auto p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] sm:p-4" tabIndex={0} role="region" aria-labelledby="hq-h">
            <table className="sans w-full border-collapse text-small" data-measure-hq>
              <thead>
                <tr className="text-left text-micro text-[var(--faint)]">
                  <th scope="col" className="px-3 py-2 font-medium">{c('question')}</th>
                  <th scope="col" className="px-2 py-2 text-right font-medium">{c('visits')}</th>
                  <th scope="col" className="w-[34%] px-3 py-2 font-medium">{c('rate')}</th>
                </tr>
              </thead>
              <tbody>
                {hq.map((q) => {
                  const r = rate(q.end, q.views);
                  return (
                    <tr key={q.slug} className="border-t border-[var(--rule)]">
                      <th scope="row" className="px-3 py-2.5 text-left font-normal">
                        <Link href={lhref(lang, `/questions/${q.slug}`)} className="hit text-[var(--ink)] hover:text-[var(--accent-ink)]">{questions.get(q.slug) ?? q.slug}</Link>
                      </th>
                      <td className="px-2 text-right tabular-nums text-[var(--ink-soft)]">{nf(q.views)}</td>
                      <td className="px-3">
                        {r === null ? (
                          <span className="text-micro text-[var(--faint)]">{c('tooFew')}</span>
                        ) : (
                          <span className="flex items-center gap-2.5">
                            <span className="w-9 shrink-0 text-right font-semibold tabular-nums">{r}%</span>
                            <Meter value={r} max={100} tone="ok" />
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="lang-h" className="min-w-0">
          <h2 id="lang-h" className="text-title font-medium leading-tight">{c('langs')}</h2>
          <p className="sans mt-1.5 text-small leading-relaxed text-[var(--ink-soft)]">{c('langsP')}</p>
          <div className="paper mt-4 p-5 sm:p-6" data-measure-langs>
            <ShareBar
              summary={(['en', 'es', 'pt'] as const).map((l) => `${pick(LANG_NAME[l], lang)} ${nf(m.langs[l])}`).join(', ')}
              parts={[
                { label: pick(LANG_NAME.en, lang), value: m.langs.en, className: 'bg-[var(--accent)]' },
                { label: pick(LANG_NAME.es, lang), value: m.langs.es, className: 'bg-[var(--gold)]' },
                { label: pick(LANG_NAME.pt, lang), value: m.langs.pt, className: 'bg-[var(--ok)]' },
              ]}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
