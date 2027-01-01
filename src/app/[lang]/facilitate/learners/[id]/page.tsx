import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BookOpen, Check, History, Lock, Users } from 'lucide-react';
import { requireUser } from '@/lib/session';
import { noteOpened } from '@/lib/activity';
import { getDb } from '@/lib/db';
import { getLang } from '@/lib/lang';
import { pick } from '@/lib/i18n';
import { STAGE_OPTIONS } from '@/lib/stage-copy';
import { lhref } from '@/lib/lang-url';
import { IconTile, PageHeader } from '@/components/ui';
import { learnerDetail } from '@/lib/learner-progress';
import { courseTracks, doneIn } from '@/lib/learner-tracks';
import { describeItem } from '@/lib/describe-item';
import { LEARNERS } from '@/lib/learner-copy';

/**
 * One learner's completion record: each course lesson by lesson, their groups, the Hard Questions
 * and Library articles they marked read, and a timeline of the same. Admins only (404 for anyone
 * else). Completion data and their own stage answer: no notes, notebook answers or Talk messages, by design.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(LEARNERS.title, await getLang()), robots: { index: false } };
}

const LOCALE = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' } as const;
const ROLE = {
  learner: { en: 'learner', es: 'participante', pt: 'participante' },
  facilitator: { en: 'facilitator', es: 'facilitador', pt: 'facilitador' },
  admin: { en: 'admin', es: 'admin', pt: 'admin' },
};
const TIMELINE = 20;

export default async function Learner({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireUser('/facilitate/learners');
  if (me.role !== 'admin') notFound();
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id)) notFound();
  const db = await getDb();
  const found = await learnerDetail(db, Number(id));
  if (!found) notFound();
  await noteOpened(db, 'learner_opened', me.id, found.user.id);
  const { user, lastActive, done, groups } = found;
  const lang = await getLang();
  const c = (k: keyof typeof LEARNERS) => pick(LEARNERS[k], lang);
  const stageOpt = found.stage ? STAGE_OPTIONS.find((o) => o.id === found.stage!.stage) : undefined;

  const date = (d: Date) => new Date(d).toLocaleDateString(LOCALE[lang], { dateStyle: 'medium' });
  const stamp = (d: Date) => new Date(d).toLocaleString(LOCALE[lang], { dateStyle: 'medium', timeStyle: 'short' });
  const when = new Map(done.map((d) => [d.item_key, d.completed_at]));
  const keys = new Set(when.keys());
  const tracks = courseTracks(lang);
  const lessonIndex = new Map(tracks.flatMap((tr) => tr.lessons.map((l) => [l.key, { track: tr.label, unit: tr.unit, pos: l.pos, title: l.title }] as const)));
  const read = done.filter((d) => d.item_key.startsWith('question:') || d.item_key.startsWith('library:'));

  type Event = { at: Date; kind: 'done' | 'group' | 'joined'; title: string; href?: string };
  const events: Event[] = [
    ...done.map((d): Event => {
      const item = describeItem(d.item_key, lang);
      // A course lesson reads as it does in its track above ("Story · Lesson 1: ..."), not by its place in the whole study.
      const inTrack = lessonIndex.get(d.item_key);
      const title = inTrack ? `${inTrack.track} · ${inTrack.unit} ${inTrack.pos}: ${inTrack.title}` : item.title;
      return { at: d.completed_at, kind: 'done', title, href: item.href };
    }),
    ...groups.filter((g) => g.role === 'member').map((g): Event => ({ at: g.since, kind: 'group', title: g.name, href: `/facilitate/groups/${g.id}` })),
    { at: user.created_at, kind: 'joined' as const, title: c('joinedSite') },
  ]
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, TIMELINE);

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate/learners'), label: c('back') }} kicker={c('kicker')} title={user.name}>
        <p className="mono mt-3 break-all text-small text-[var(--ink-soft)]">{user.email}</p>
        <p className="sans mt-4 flex flex-wrap items-center gap-2 text-small text-[var(--ink-soft)]">
          {user.role !== 'learner' && <span className={`pill ${user.role === 'admin' ? 'pill-accent' : 'pill-ok'}`}>{pick(ROLE[user.role as keyof typeof ROLE], lang) || user.role}</span>}
          <span className="pill">{c('joined')}: {date(user.created_at)}</span>
          <span className="pill">{c('lastActive')}: {lastActive ? date(lastActive) : c('never')}</span>
        </p>
        <p className="sans mt-5 flex max-w-[60ch] items-start gap-2 text-small text-[var(--ink-soft)]" data-learners-privacy>
          <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
          <span>{c('privacy')}</span>
        </p>
      </PageHeader>

      <section aria-labelledby="courses-h" className="mt-10">
        <h2 id="courses-h" className="kicker kicker-accent">{c('courses')}</h2>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {tracks.map((tr) => {
            const n = doneIn(tr, keys);
            const total = tr.lessons.length;
            return (
              <section key={tr.id} aria-labelledby={`t-${tr.id}`} className={`paper p-5 sm:p-6 ${total > 6 ? 'lg:col-span-2' : ''}`} data-track={tr.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-3">
                  <h3 id={`t-${tr.id}`} className="text-title font-medium leading-snug">{tr.label}</h3>
                  <span className={`pill ${n === total ? 'pill-ok' : n > 0 ? 'pill-accent' : ''}`} data-track-count={`${n}/${total}`}>
                    {n === 0 ? c('notStarted') : `${n} / ${total}`}
                  </span>
                </div>
                <span className="learner-meter-bar mt-3" aria-hidden="true"><span style={{ width: `${total ? Math.round((n / total) * 100) : 0}%` }} /></span>
                <ol className={`mt-4 grid list-none gap-x-8 gap-y-1 p-0 ${total > 6 ? 'md:grid-cols-2' : ''}`}>
                  {tr.lessons.map((l) => {
                    const at = when.get(l.key);
                    return (
                      <li key={l.key} className="flex min-h-11 items-center gap-3 border-b border-[var(--rule)] py-1.5 last:border-b-0" data-lesson={l.key} data-done={at ? 'yes' : 'no'}>
                        <span className={`lesson-dot sans ${at ? 'is-done' : ''}`} aria-hidden="true">{at ? <Check size={12} strokeWidth={3} /> : l.pos}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-ui leading-snug">
                            <span className="sans text-micro text-[var(--faint)]">{tr.unit} {l.pos} · </span>
                            {l.title}
                          </span>
                        </span>
                        <span className={`sans shrink-0 text-right text-micro ${at ? 'text-[var(--ok)]' : 'text-[var(--faint)]'}`}>
                          <span className="sr-only">{at ? c('done') : c('notDone')}</span>
                          {at ? <time dateTime={new Date(at).toISOString()}>{date(at)}</time> : <span aria-hidden="true">{c('notDone')}</span>}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              </section>
            );
          })}
        </div>
      </section>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section aria-labelledby="groups-h" className="paper p-5 sm:p-6">
          <h2 id="groups-h" className="flex items-center gap-3 text-title font-medium"><IconTile><Users size={18} /></IconTile> {c('groups')}</h2>
          {groups.length === 0 ? (
            <p className="sans mt-4 text-small text-[var(--ink-soft)]">{c('noGroups')}</p>
          ) : (
            <ul className="mt-4 list-none space-y-1 p-0">
              {groups.map((g) => (
                <li key={`${g.role}-${g.id}`} className="flex flex-wrap items-center gap-2 border-b border-[var(--rule)] py-2 last:border-b-0" data-group={g.id}>
                  <Link href={lhref(lang, `/facilitate/groups/${g.id}`)} className="inline-flex min-h-11 flex-1 items-center font-medium">{g.name}</Link>
                  <span className={`pill ${g.role === 'member' ? '' : 'pill-ok'}`}>{c(g.role)}</span>
                  {g.archived && <span className="pill desk-none">{c('archived')}</span>}
                  <span className="sans text-micro text-[var(--faint)]">{c('since')} {date(g.since)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="read-h" className="paper p-5 sm:p-6">
          <h2 id="read-h" className="flex items-center gap-3 text-title font-medium"><IconTile><BookOpen size={18} /></IconTile> {c('read')}</h2>
          {read.length === 0 ? (
            <p className="sans mt-4 text-small text-[var(--ink-soft)]">{c('noneRead')}</p>
          ) : (
            <ul className="mt-4 list-none space-y-1 p-0">
              {read.map((d) => {
                const item = describeItem(d.item_key, lang);
                return (
                  <li key={d.item_key} className="flex flex-wrap items-center gap-x-3 gap-y-0.5 border-b border-[var(--rule)] py-2 last:border-b-0" data-read={d.item_key}>
                    <span className="kicker w-full sm:w-auto">{d.item_key.startsWith('question:') ? c('questionKind') : c('libraryKind')}</span>
                    <Link href={lhref(lang, item.href)} className="inline-flex min-h-11 min-w-0 flex-1 items-center leading-snug">{item.title}</Link>
                    <time className="sans text-micro text-[var(--faint)]" dateTime={new Date(d.completed_at).toISOString()}>{date(d.completed_at)}</time>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <section aria-labelledby="activity-h" className="paper mt-4 p-5 sm:p-6">
        <h2 id="activity-h" className="flex items-center gap-3 text-title font-medium"><IconTile><History size={18} /></IconTile> {c('activity')}</h2>
        <ol className="mt-4 list-none p-0">
          {events.map((e, i) => (
            <li key={i} className="grid gap-x-5 border-b border-[var(--rule)] py-1 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:items-center" data-event={e.kind}>
              <p className="sans flex items-center gap-2 text-micro text-[var(--faint)]">
                <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${e.kind === 'done' ? 'bg-[var(--ok)]' : 'bg-[var(--accent)]'}`} />
                <time dateTime={new Date(e.at).toISOString()}>{stamp(e.at)}</time>
              </p>
              <p className="min-w-0 leading-snug">
                {e.kind !== 'joined' && <span className="sans mr-2 text-micro text-[var(--ink-soft)]">{e.kind === 'done' ? c('markedDone') : c('joinedGroup')}:</span>}
                {e.href ? <Link href={lhref(lang, e.href)} className="inline-flex min-h-11 items-center">{e.title}</Link> : e.title}
              </p>
            </li>
          ))}
        </ol>
      </section>

      <section className="paper mt-6 rounded-surface p-5" aria-labelledby="stage-h" data-stage>
        <h2 id="stage-h" className="kicker">{c('stageLabel')}</h2>
        <p className="mt-2 text-body font-medium">
          {stageOpt ? pick(stageOpt.label, lang) : c('stageNone')}
          {found.stage && <span className="sans ml-2 text-small font-normal text-[var(--ink-soft)]">{date(found.stage.updated_at)}</span>}
        </p>
        <p className="sans mt-2 flex max-w-[60ch] items-start gap-2 text-small text-[var(--ink-soft)]">
          <Lock size={15} aria-hidden="true" className="mt-0.5 shrink-0" />
          <span>{c('stageNote')}</span>
        </p>
      </section>
    </div>
  );
}
