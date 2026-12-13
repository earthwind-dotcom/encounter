'use client';

import { useActionState, useEffect, useId, useRef } from 'react';
import { createCohortAction, joinCohortAction, type FormState } from '@/app/actions';
import { pick, type Lang } from '@/lib/i18n';
import { BookOpenText, Compass } from 'lucide-react';
import { GROUP_COURSES, GROUP_COURSE_IDS, type GroupCourse } from '@/lib/group-course';
import { GROUP_COURSE_COPY } from '@/lib/group-course-copy';

export function CreateCohortForm({ lang, counts }: { lang: Lang; counts: Record<GroupCourse, number> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createCohortAction, undefined);
  const ref = useRef<HTMLFormElement>(null);
  const errId = useId();
  const describe = state?.error ? errId : undefined;
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="paper grid gap-4 p-5 sm:grid-cols-[1fr_auto] sm:items-end sm:p-6">
      <label className="field !mb-0"><span>{pick({ en: 'Group name', es: 'Nombre del grupo', pt: 'Nome do grupo' }, lang)}</span><input aria-describedby={describe} aria-invalid={state?.error ? true : undefined} className="input" name="name" placeholder={pick({ en: 'Faith Chapel, spring cohort', es: 'Faith Chapel, grupo de primavera', pt: 'Faith Chapel, turma de primavera' }, lang)} required maxLength={80} /></label>
      <label className="field !mb-0"><span>{pick({ en: 'Starts (optional)', es: 'Empieza (opcional)', pt: 'Começa (opcional)' }, lang)}</span><input className="input" name="starts_on" type="date" /></label>
      <CourseChoice lang={lang} name="course" counts={counts} className="sm:col-span-2" />
      <div className="sm:col-span-2">
        <button className="btn" disabled={pending}>{pick({ en: 'Start a group', es: 'Crear un grupo', pt: 'Criar um grupo' }, lang)}</button>
      </div>
      {state?.error && <p id={errId} className="error sm:col-span-2" role="alert">{state.error}</p>}
    </form>
  );
}

/**
 * The two courses a group can run, as two radio cards (no script needed: the checked card styles
 * itself with :has). Used when starting a group; the default is Come and See.
 */
export function CourseChoice({ lang, name, counts, value = 'course', className = '' }: { lang: Lang; name: string; counts: Record<GroupCourse, number>; value?: GroupCourse; className?: string }) {
  const legendId = useId();
  return (
    <fieldset className={`min-w-0 ${className}`} aria-labelledby={legendId}>
      <legend id={legendId} className="sans mb-2 text-micro font-[550] text-[var(--ink-soft)]">{pick(GROUP_COURSE_COPY.chooseCourse, lang)}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {GROUP_COURSE_IDS.map((id) => {
          const Icon = id === 'study' ? BookOpenText : Compass;
          return (
            <label
              key={id}
              className="course-choice well relative flex min-h-11 cursor-pointer items-start gap-3 p-4 pr-10 transition-colors hover:!bg-[var(--glass-inner-hover)] has-[:checked]:!border-[var(--accent)] has-[:checked]:!bg-[var(--accent-soft)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]"
            >
              <input type="radio" name={name} value={id} defaultChecked={id === value} className="peer sr-only" />
              <span aria-hidden="true" className="course-choice-dot absolute right-4 top-4 grid h-5 w-5 place-items-center rounded-full border-2 border-[var(--rule-strong)]" />
              <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--accent)]" />
              <span className="min-w-0">
                <span className="block font-medium leading-snug">{pick(GROUP_COURSES[id].name, lang)}</span>
                <span className="sans mt-0.5 block text-small leading-snug text-[var(--ink-soft)]">{pick(GROUP_COURSES[id].short, lang).replace('{n}', String(counts[id]))}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function JoinCohortForm({ lang }: { lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinCohortAction, undefined);
  const errId = useId();
  return (
    <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="field !mb-0">
        <span>{pick({ en: 'Group code', es: 'Código del grupo', pt: 'Código do grupo' }, lang)}</span>
        <input aria-describedby={state?.error ? errId : undefined} aria-invalid={state?.error ? true : undefined} className="input mono !w-44 uppercase tracking-[.2em]" name="code" required maxLength={12} autoComplete="off" />
      </label>
      <button className="btn btn-ghost" disabled={pending}>{pick({ en: 'Join', es: 'Unirme', pt: 'Entrar' }, lang)}</button>
      {state?.error && <p id={errId} className="error w-full" role="alert">{state.error}</p>}
      {state?.ok && <p className="w-full text-ui text-[var(--ok)]" role="status">{pick({ en: 'You’re in.', es: 'Ya estás dentro.', pt: 'Você está dentro.' }, lang)}</p>}
    </form>
  );
}

/** The one-tap join on /join/CODE. The action redirects back to the link, which then says "You're in". */
export function JoinLinkForm({ code, label, lang }: { code: string; label: string; lang: Lang }) {
  const [state, action, pending] = useActionState<FormState, FormData>(joinCohortAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="code" value={code} />
      <input type="hidden" name="from" value="link" />
      <button className="btn w-full sm:w-auto" disabled={pending}>
        {pending ? pick({ en: 'Joining…', es: 'Uniéndote…', pt: 'Entrando…' }, lang) : label}
      </button>
      {state?.error && <p className="error mt-3" role="alert">{state.error}</p>}
    </form>
  );
}
