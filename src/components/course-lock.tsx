import Link from 'next/link';
import { CalendarDays, Check, ShieldCheck, UserRound, Users } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { kindCourse } from '@/lib/group-course';
import { ASK_ABOUT_GROUP, groupPrivacy } from '@/lib/join';
import { formatClock, weekdayNames, weekdayOf } from '@/lib/schedule';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';
import { TRACK_META, type KindTrack } from '@/lib/study-tracks';
import type { OpenGroup } from '@/lib/cohorts';
import { JoinOpenGroupForm } from './cohort-forms';

const C = {
  why: {
    en: 'A law, a psalm or a prophet opens up when other people are reading it too: they see what you missed, and they ask what you didn’t think to. So each of these six courses is read with a group, a lesson a week.',
    es: 'Una ley, un salmo o un profeta se abre cuando otras personas también lo están leyendo: ven lo que se te escapó y preguntan lo que no se te ocurrió. Por eso cada uno de estos seis cursos se lee con un grupo, una lección por semana.',
    pt: 'Uma lei, um salmo ou um profeta se abre quando outras pessoas também estão lendo: elas veem o que você não viu e perguntam o que não passou pela sua cabeça. Por isso cada um destes seis cursos é lido com um grupo, uma lição por semana.',
  },
  finish: { en: 'Finish {base}', es: 'Termina {base}', pt: 'Termine {base}' },
  finishP: {
    en: 'It teaches the four steps every one of these courses uses: observe, investigate, interpret, reflect.',
    es: 'Enseña los cuatro pasos que usan todos estos cursos: observar, investigar, interpretar y reflexionar.',
    pt: 'Ensina os quatro passos que todos estes cursos usam: observar, investigar, interpretar e refletir.',
  },
  finished: { en: 'You’ve finished it.', es: 'Ya lo terminaste.', pt: 'Você já terminou.' },
  count: { en: '{d} of {t} lessons done', es: '{d} de {t} lecciones hechas', pt: '{d} de {t} lições feitas' },
  join: { en: 'Join a group', es: 'Únete a un grupo', pt: 'Entre num grupo' },
  openP: { en: 'These groups are open now. They’re for adults.', es: 'Estos grupos están abiertos ahora. Son para adultos.', pt: 'Estes grupos estão abertos agora. São para adultos.' },
  openWait: {
    en: 'These groups are open now, for adults. You can join one when you’ve finished {base}.',
    es: 'Estos grupos están abiertos ahora, para adultos. Puedes unirte a uno cuando termines {base}.',
    pt: 'Estes grupos estão abertos agora, para adultos. Você pode entrar num deles quando terminar {base}.',
  },
  none: {
    en: 'No group is open for this course right now. Tell us you’d like one and a real person will write back.',
    es: 'Ahora mismo no hay un grupo abierto para este curso. Dinos que quieres uno y una persona real te responderá.',
    pt: 'No momento não há um grupo aberto para este curso. Diga que você quer um e uma pessoa real vai responder.',
  },
  ask: { en: 'Ask about a group', es: 'Preguntar por un grupo', pt: 'Perguntar sobre um grupo' },
  code: { en: 'I have a group code', es: 'Tengo un código de grupo', pt: 'Tenho um código de grupo' },
  codeP: { en: 'A code from a leader opens the course right away.', es: 'Un código de quien dirige abre el curso de inmediato.', pt: 'Um código de quem conduz abre o curso na hora.' },
  with: { en: 'with', es: 'con', pt: 'com' },
  starts: { en: 'starts', es: 'empieza', pt: 'começa' },
} satisfies Record<string, Record<Lang, string>>;

const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' };
const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

/**
 * The card one of the six courses shows a member who has no group for it (src/lib/study-tracks.ts
 * trackOpen): why it is read together, then the two steps in, with the groups they can join.
 */
export function CourseLock({
  lang,
  track,
  doneN,
  total,
  next,
  groups,
  returnTo,
}: {
  lang: Lang;
  track: KindTrack;
  doneN: number;
  total: number;
  next?: { href: string; label: string };
  groups: OpenGroup[];
  /** Where joining brings the reader back to: this course or lesson, now open. */
  returnTo: string;
}) {
  const tx = (k: keyof typeof C) => pick(C[k], lang).replace('{base}', base);
  const base = pick(TRACK_META.basics.name, lang);
  const name = pick(TRACK_META[track].name, lang);
  const ready = doneN >= total;
  const title = pick({ en: `${name} is read with a group`, es: `${name} se lee con un grupo`, pt: `${name} é lido com um grupo` }, lang);
  const days = weekdayNames(lang);
  const num = 'mono grid h-8 w-8 shrink-0 place-items-center rounded-full text-small font-semibold';
  return (
    <section className="paper relative overflow-hidden !rounded-surface p-6 sm:p-8" aria-label={title} data-course-lock={track}>
      <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,var(--accent-glow),transparent)] blur-xl" />
      <div className="relative">
        <div className="flex items-start gap-4 sm:gap-5">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]"><Users size={20} aria-hidden="true" /></span>
          <div className="min-w-0">
            <h2 className="text-title font-medium leading-tight">{title}</h2>
            <p className="mt-2 max-w-[60ch] text-ui leading-relaxed text-[var(--ink-soft)]">{tx('why')}</p>
          </div>
        </div>

        <ol className="m-0 mt-7 grid list-none gap-6 border-t border-[var(--rule)] p-0 pt-6">
          <li className="flex gap-4">
            <span aria-hidden="true" className={`${num} ${ready ? 'bg-[var(--ok)] text-[var(--paper)]' : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'}`}>{ready ? <Check size={15} strokeWidth={3} /> : 1}</span>
            <div className="min-w-0 flex-1">
              <h3 className="m-0 text-body font-medium leading-8">{tx('finish')}</h3>
              {ready ? (
                <p className="sans mt-0.5 text-small text-[var(--ink-soft)]">{tx('finished')}</p>
              ) : (
                <>
                  <p className="mt-0.5 max-w-[56ch] text-ui leading-relaxed text-[var(--ink-soft)]">{tx('finishP')}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
                    {next && <Link href={lhref(lang, next.href)} className="btn btn-sm min-h-11">{next.label} →</Link>}
                    <span className="sans text-small text-[var(--ink-soft)]">{tx('count').replace('{d}', String(doneN)).replace('{t}', String(total))}</span>
                  </div>
                </>
              )}
            </div>
          </li>
          <li className="flex gap-4">
            <span aria-hidden="true" className={`${num} bg-[var(--accent-soft)] text-[var(--accent-ink)]`}>2</span>
            <div className="min-w-0 flex-1">
              <h3 className="m-0 text-body font-medium leading-8">{tx('join')}</h3>
              <p className="mt-0.5 max-w-[56ch] text-ui leading-relaxed text-[var(--ink-soft)]">{groups.length ? tx(ready ? 'openP' : 'openWait') : tx('none')}</p>
              {groups.length > 0 && (
                <>
                  <ul className="m-0 mt-4 grid list-none gap-2.5 p-0" data-open-groups>
                    {groups.map((g) => {
                      const weekday = g.meets_weekday ?? (g.starts_on ? weekdayOf(g.starts_on) : null);
                      const clock = formatClock(g.meets_at, lang);
                      const when = [weekday === null ? null : days[weekday], clock].filter(Boolean).join(', ');
                      return (
                        <li key={g.id} className="well flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <span className="min-w-0">
                            <span className="block break-words font-medium leading-snug">{g.name}</span>
                            <span className="sans mt-1 flex flex-wrap gap-x-4 gap-y-1 text-small text-[var(--ink-soft)]">
                              {g.leader && <span className="inline-flex items-center gap-1.5"><UserRound size={13} aria-hidden="true" /> {tx('with')} {g.leader}</span>}
                              {(when || g.starts_on) && (
                                <span className="inline-flex items-center gap-1.5"><CalendarDays size={13} aria-hidden="true" /> {[when, g.starts_on && `${tx('starts')} ${day(g.starts_on, lang)}`].filter(Boolean).join(' · ')}</span>
                              )}
                            </span>
                          </span>
                          {ready && <JoinOpenGroupForm id={g.id} name={g.name} returnTo={returnTo} lang={lang} />}
                        </li>
                      );
                    })}
                  </ul>
                  <p className="sans mt-3 flex max-w-[68ch] gap-2 text-micro leading-relaxed text-[var(--ink-soft)]">
                    <ShieldCheck size={14} className="mt-0.5 shrink-0 text-[var(--ok)]" aria-hidden="true" />
                    <span>{groupPrivacy(kindCourse(track), lang)} <Link href={lhref(lang, SAFEGUARDING_PATH)}>{pick(SAFE_LINK, lang)}</Link></span>
                  </p>
                </>
              )}
              <p className="sans mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-small">
                {!groups.length && <Link href={lhref(lang, ASK_ABOUT_GROUP)} className="btn btn-ghost btn-sm min-h-11">{tx('ask')}</Link>}
                <Link href={lhref(lang, '/account#group')} className="hit font-medium">{tx('code')}</Link>
                <span className="text-[var(--ink-soft)]">{tx('codeP')}</span>
              </p>
            </div>
          </li>
        </ol>
      </div>
    </section>
  );
}

/** How one of the six courses opens, said to a visitor: on its page, and on each of its lessons. */
export const readWithGroup = (name: string, lang: Lang) =>
  pick({ en: `${name} walks the four steps of On Its Own Terms through one kind of writing, and it is read with a group. Finish that course first, then join one, or come in with a code from a leader. A free account keeps your place and your notebook, private to you. No mailing list.`, es: `${name} recorre los cuatro pasos de En sus propios términos en un tipo de escrito, y se lee con un grupo. Termina primero ese curso y luego únete a uno, o entra con un código de quien dirige. Una cuenta gratis guarda dónde vas y tu cuaderno, privado. Sin listas de correo.`, pt: `${name} percorre os quatro passos de Nos termos dela num tipo de texto, e é lido com um grupo. Termine primeiro esse curso e depois entre num grupo, ou venha com um código de quem conduz. Uma conta grátis guarda onde você está e seu caderno, privado. Sem lista de e-mails.` }, lang);
