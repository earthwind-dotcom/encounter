import Link from 'next/link';
import { Check, LockKeyhole } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { KIND_TRACKS, TRACK_META, type KindTrack } from '@/lib/study-tracks';

export interface ShelfCourse {
  track: KindTrack;
  question: string;
  lessons: number;
  done: number;
}

/**
 * The six kinds-of-writing courses as a shelf (on /study and at the end of each course): name, what
 * it reads, how far the reader has come, and a lock until On Its Own Terms is finished.
 */
export function CourseShelf({
  lang,
  courses,
  open,
  member,
  current,
  headingId = 'shelf-h',
  title,
  dek,
}: {
  lang: Lang;
  courses: ShelfCourse[];
  /** The member has unlocked the six (src/lib/study-tracks.ts kindsOpen). */
  open: boolean;
  member: boolean;
  /** The course this shelf sits in, left out of it. */
  current?: KindTrack;
  headingId?: string;
  title: string;
  dek: string;
}) {
  const shown = KIND_TRACKS.filter((t) => t !== current)
    .map((t) => courses.find((c) => c.track === t))
    .filter((c): c is ShelfCourse => !!c);
  const L = {
    lessons: { en: 'lessons', es: 'lecciones', pt: 'lições' },
    of: { en: 'of', es: 'de', pt: 'de' },
    locked: { en: 'Opens after On Its Own Terms', es: 'Se abre después de En sus propios términos', pt: 'Abre depois de Nos termos dela' },
    done: { en: 'Finished', es: 'Terminado', pt: 'Concluído' },
  };
  return (
    <section className="mt-14" aria-labelledby={headingId}>
      <p className="kicker kicker-accent">{pick({ en: 'Six courses', es: 'Seis cursos', pt: 'Seis cursos' }, lang)}</p>
      <h2 id={headingId} className="mt-1.5 max-w-[30ch] text-title font-medium leading-tight">{title}</h2>
      <p className="mt-2 max-w-[62ch] text-ui leading-relaxed text-[var(--ink-soft)]">{dek}</p>
      <ol className="mt-6 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((c) => {
          const meta = TRACK_META[c.track];
          const finished = member && c.done === c.lessons && c.lessons > 0;
          const locked = member && !open;
          return (
            <li key={c.track} className="min-w-0">
              <Link href={lhref(lang, meta.path)} className="paper lift group flex h-full flex-col rounded-surface p-5 text-[var(--ink)]">
                <span className="flex items-center justify-between gap-3">
                  <span className="kicker">{`${String(KIND_TRACKS.indexOf(c.track) + 1).padStart(2, '0')} · ${pick(meta.kicker, lang)}`}</span>
                  {finished ? (
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-[var(--ok)] text-[var(--paper)]" role="img" aria-label={pick(L.done, lang)}><Check size={14} aria-hidden="true" /></span>
                  ) : locked ? (
                    <span className="text-[var(--faint)]" role="img" aria-label={pick(L.locked, lang)}><LockKeyhole size={15} aria-hidden="true" /></span>
                  ) : null}
                </span>
                <span className="mt-3 block text-title font-medium leading-tight">{pick(meta.name, lang)}</span>
                <span className="mt-1.5 block text-ui leading-snug text-[var(--ink-soft)]">{c.question}</span>
                <span className="sans mt-auto flex items-center justify-between gap-3 pt-4 text-micro text-[var(--faint)]">
                  <span>{member && c.done > 0 ? `${c.done} ${pick(L.of, lang)} ${c.lessons} ${pick(L.lessons, lang)}` : `${c.lessons} ${pick(L.lessons, lang)}`}</span>
                  {locked && <span>{pick(L.locked, lang)}</span>}
                </span>
                {member && c.done > 0 && (
                  <span aria-hidden="true" className="mt-2 block h-1 overflow-hidden rounded-full bg-[var(--glass-inner-2)]">
                    <span className="block h-full rounded-full bg-[var(--ok)]" style={{ width: `${Math.round((c.done / c.lessons) * 100)}%` }} />
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
