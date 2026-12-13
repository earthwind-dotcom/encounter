import Link from 'next/link';
import { LockKeyhole } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { TRACK_META } from '@/lib/study-tracks';

/**
 * The card a kinds-of-writing course shows until On Its Own Terms is finished (src/lib/study-tracks.ts):
 * why it waits, how far the reader has come, and the lesson to do next.
 */
export function CourseLock({
  lang,
  courseName,
  doneN,
  total,
  next,
  className = '',
}: {
  lang: Lang;
  courseName: string;
  doneN: number;
  total: number;
  next?: { href: string; label: string };
  className?: string;
}) {
  const base = pick(TRACK_META.basics.name, lang);
  const left = total - doneN;
  const title = pick({ en: `${courseName} opens after ${base}`, es: `${courseName} se abre después de ${base}`, pt: `${courseName} abre depois de ${base}` }, lang);
  return (
    <section className={`paper relative overflow-hidden !rounded-surface p-6 sm:p-8 ${className}`} aria-label={title}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-xl" />
      <div className="relative flex flex-wrap items-start gap-5">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><LockKeyhole size={20} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-title font-medium leading-tight">{title}</h2>
          <p className="mt-2 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">
            {pick(
              {
                en: `Each kind of writing walks the same four steps: observe, investigate, interpret, reflect. ${base} teaches them first, so this course can use them from the first page.`,
                es: `Cada tipo de escrito recorre los mismos cuatro pasos: observar, investigar, interpretar y reflexionar. ${base} los enseña primero, para que este curso pueda usarlos desde la primera página.`,
                pt: `Cada tipo de texto percorre os mesmos quatro passos: observar, investigar, interpretar e refletir. ${base} os ensina primeiro, para que este curso possa usá-los desde a primeira página.`,
              },
              lang,
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
            <span className="sans text-small text-[var(--ink-soft)]">
              {left === 1
                ? pick({ en: `${doneN} of ${total} lessons done · 1 to go`, es: `${doneN} de ${total} lecciones hechas · falta 1`, pt: `${doneN} de ${total} lições feitas · falta 1` }, lang)
                : pick({ en: `${doneN} of ${total} lessons done · ${left} to go`, es: `${doneN} de ${total} lecciones hechas · faltan ${left}`, pt: `${doneN} de ${total} lições feitas · faltam ${left}` }, lang)}
            </span>
            {next && (
              <Link href={lhref(lang, next.href)} className="btn btn-sm">
                {next.label} →
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
