'use client';

import { startTransition, useActionState, useEffect, useId, useRef, useState } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { Check, EyeOff, Flag, PencilLine, RotateCcw, Send, Trash2 } from 'lucide-react';
import {
  deleteLeftPostsAction,
  deletePostAction,
  editPostAction,
  handleReportAction,
  markForumReadAction,
  moderatePostAction,
  replyAction,
  reportPostAction,
  startThreadAction,
  type ForumState,
} from '@/app/forum-actions';
import { ERRORS, FORUM, REASONS } from '@/lib/forum-copy';
import { LIMITS } from '@/lib/forum-text';
import { pick, type Lang } from '@/lib/i18n';

type Action = (prev: ForumState, form: FormData) => Promise<ForumState>;

/**
 * One of the forum's forms. React clears a form once its action has run, which would wipe what
 * someone wrote when the answer is an error or the connection drops, so on either the words go back
 * in (a new `round` remounts the fields) and focus moves to the message.
 */
function useForumForm(action: Action, lang: Lang, onDone?: () => void) {
  const [kept, setKept] = useState<Record<string, string>>({});
  const [round, setRound] = useState(0);
  const [state, run, pending] = useActionState<ForumState, FormData>(async (prev, form) => {
    let r: ForumState;
    try {
      r = await action(prev, form);
    } catch (e) {
      unstable_rethrow(e); // a redirect is how "posted" and "deleted" answer
      r = { error: pick(ERRORS.offline, lang) };
    }
    if (r?.error) {
      setKept(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string') as [string, string][]));
      setRound((n) => n + 1);
    } else {
      setKept({});
      onDone?.();
    }
    return r;
  }, undefined);
  const msg = useRef<HTMLParagraphElement>(null);
  const errId = useId();
  useEffect(() => {
    if (state?.error) msg.current?.focus();
  }, [state, round]);
  return {
    run,
    pending,
    round,
    ok: !!state?.ok && !pending,
    v: (name: string, fallback = '') => kept[name] ?? fallback,
    describe: state?.error ? errId : undefined,
    error: state?.error ? <p ref={msg} id={errId} tabIndex={-1} className="error m-0 mb-3" role="alert">{state.error}</p> : null,
  };
}

const Busy = ({ pending, className = 'btn', children, ...rest }: { pending: boolean; className?: string; children: React.ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) => (
  // aria-disabled, not disabled: focus stays on the button while it works.
  <button {...rest} className={`${className} min-h-11`} aria-disabled={pending || undefined} onClick={(e) => (pending ? e.preventDefault() : rest.onClick?.(e))}>{children}</button>
);

export interface LessonGroup { id: string; title: string; items: { key: string; label: string }[] }

export function StartForm({ lang, group, lessons, title = '', item = '' }: { lang: Lang; group: number; lessons: LessonGroup[]; title?: string; item?: string }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(startThreadAction, lang);
  return (
    <form action={f.run} key={f.round} data-forum-start>
      <input type="hidden" name="group" value={group} />
      <label className="field"><span>{c('fTitle')}</span><input className="input" name="title" required maxLength={LIMITS.title} placeholder={c('fTitleEg')} defaultValue={f.v('title', title)} autoComplete="off" aria-describedby={f.describe} /></label>
      <label className="field">
        <span>{c('fLesson')}</span>
        <select className="input" name="item" defaultValue={f.v('item', item)} aria-describedby={f.describe}>
          <option value="">{c('noLesson')}</option>
          {lessons.map((g) => (
            <optgroup key={g.id} label={g.title}>
              {g.items.map((i) => <option key={i.key} value={i.key}>{i.label}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <label className="field !mb-2"><span>{c('fBody')}</span><textarea className="input !min-h-48" name="body" required maxLength={LIMITS.body} defaultValue={f.v('body')} aria-describedby={f.describe} /></label>
      <p className="sans m-0 mb-5 text-micro text-[var(--faint)]">{c('plain')}</p>
      {f.error}
      <Busy pending={f.pending} className="btn w-full sm:w-auto"><Send size={15} aria-hidden="true" /> {f.pending ? c('posting') : c('post')}</Busy>
    </form>
  );
}

export function ReplyForm({ lang, group, thread }: { lang: Lang; group: number; thread: number }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(replyAction, lang);
  return (
    <form action={f.run} data-forum-reply>
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="thread" value={thread} />
      <label className="field !mb-2" key={f.round}><span>{c('yourReply')}</span><textarea className="input" name="body" required maxLength={LIMITS.body} defaultValue={f.v('body')} aria-describedby={f.describe} /></label>
      <p className="sans m-0 mb-4 text-micro text-[var(--faint)]">{c('plain')}</p>
      {f.error}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Busy pending={f.pending}><Send size={15} aria-hidden="true" /> {f.pending ? c('posting') : c('reply')}</Busy>
        <span role="status" className="sans text-small text-[var(--ok)]">{f.ok && <span className="inline-flex items-center gap-1.5"><Check size={15} aria-hidden="true" /> {c('replied')}</span>}</span>
      </div>
    </form>
  );
}

/** Tells the server this conversation has been seen up to its last post. */
export function MarkRead({ group, thread, last }: { group: number; thread: number; last: number }) {
  useEffect(() => {
    startTransition(() => void markForumReadAction(group, thread, last).catch(() => {}));
  }, [group, thread, last]);
  return null;
}

type Panel = 'edit' | 'delete' | 'report' | 'moderate';
const TOOL = 'sans inline-flex min-h-11 min-w-11 cursor-pointer items-center gap-1.5 rounded-control px-2.5 text-small text-[var(--ink-soft)] transition-colors hover:bg-[var(--glass-inner-hover)] hover:text-[var(--accent-ink)]';

/**
 * A post's words, and what this reader may do with it: edit or delete their own, report someone
 * else's, hide one (admins). Each opens under the post; editing takes the words' place. `children`
 * is the post as the server drew it.
 */
export function PostTools({
  lang,
  group,
  post,
  can,
  hidden,
  reported,
  label,
  children,
}: {
  lang: Lang;
  group: number;
  post: { id: number; title: string | null; body: string };
  can: { edit: boolean; delete: boolean; report: boolean; moderate: boolean };
  hidden: boolean;
  reported: boolean;
  /** "by Ana, 2 hours ago": which post a button is about, for screen readers. */
  label: string;
  children: React.ReactNode;
}) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [from, setFrom] = useState<Panel | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const open = (p: Panel) => { setFrom(p); setPanel(p); };
  const close = () => setPanel(null);
  // Back to the button that opened the panel.
  useEffect(() => {
    if (!panel && from) row.current?.querySelector<HTMLElement>(`[data-tool="${from}"], [data-tool]`)?.focus();
  }, [panel, from]);
  const tool = (p: Panel, icon: React.ReactNode, text: string) => (
    <button type="button" className={TOOL} data-tool={p} onClick={() => open(p)}>{icon}{text}<span className="sr-only"> {label}</span></button>
  );
  const any = can.edit || can.delete || can.report || can.moderate || reported;
  return (
    <>
      {panel !== 'edit' && children}
      {!panel && any && (
        <div ref={row} className="no-print -mx-2.5 mt-2 flex flex-wrap items-center gap-x-1">
          {can.edit && tool('edit', <PencilLine size={14} aria-hidden="true" />, c('edit'))}
          {can.delete && tool('delete', <Trash2 size={14} aria-hidden="true" />, c('delete'))}
          {can.report && !reported && tool('report', <Flag size={14} aria-hidden="true" />, c('report'))}
          {reported && <span className="sans inline-flex min-h-11 items-center gap-1.5 px-2.5 text-small text-[var(--faint)]" role="status"><Flag size={14} aria-hidden="true" /> {c('reported')}</span>}
          {can.moderate && tool('moderate', hidden ? <RotateCcw size={14} aria-hidden="true" /> : <EyeOff size={14} aria-hidden="true" />, hidden ? c('restore') : c('hide'))}
        </div>
      )}
      {panel === 'edit' && <EditForm lang={lang} group={group} post={post} close={close} />}
      {panel === 'delete' && <DeleteForm lang={lang} group={group} post={post.id} close={close} />}
      {panel === 'report' && <ReportForm lang={lang} group={group} post={post.id} close={close} />}
      {panel === 'moderate' && <div className="well mt-3 p-4"><ModerateForm lang={lang} post={post.id} hidden={hidden} close={close} autoFocus /></div>}
    </>
  );
}

const Cancel = ({ lang, close }: { lang: Lang; close: () => void }) => <button type="button" className="btn btn-ghost min-h-11" onClick={close}>{pick(FORUM.cancel, lang)}</button>;

function EditForm({ lang, group, post, close }: { lang: Lang; group: number; post: { id: number; title: string | null; body: string }; close: () => void }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(editPostAction, lang, close);
  return (
    <form action={f.run} key={f.round} className="mt-3">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="post" value={post.id} />
      {post.title !== null && <label className="field"><span>{c('fTitle')}</span><input className="input" name="title" required maxLength={LIMITS.title} defaultValue={f.v('title', post.title)} aria-describedby={f.describe} /></label>}
      <label className="field"><span>{c('fBody')}</span><textarea autoFocus className="input !min-h-40" name="body" required maxLength={LIMITS.body} defaultValue={f.v('body', post.body)} aria-describedby={f.describe} /></label>
      {f.error}
      <div className="flex flex-wrap gap-2"><Busy pending={f.pending}>{c('save')}</Busy><Cancel lang={lang} close={close} /></div>
    </form>
  );
}

/** Asks once, then deletes. Focus goes to the page's heading, since the post it was on is gone. */
export function DeleteForm({ lang, group, post, close }: { lang: Lang; group?: number; post: number; close: () => void }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(deletePostAction, lang, () => document.querySelector<HTMLElement>('[data-forum-top]')?.focus());
  return (
    <form action={f.run} className="confirm-pop well mt-3 flex flex-wrap items-center gap-2 p-3 sm:p-4" role="group" aria-label={c('deleteQ')}>
      {group && <input type="hidden" name="group" value={group} />}
      <input type="hidden" name="post" value={post} />
      <span className="sans mr-auto text-ui font-medium">{c('deleteQ')}</span>
      {f.error}
      <Busy pending={f.pending} className="btn btn-danger" autoFocus>{c('deleteYes')}</Busy>
      <Cancel lang={lang} close={close} />
    </form>
  );
}

function ReportForm({ lang, group, post, close }: { lang: Lang; group: number; post: number; close: () => void }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(reportPostAction, lang);
  const [why, setWhy] = useState('');
  const top = useRef<HTMLParagraphElement>(null);
  useEffect(() => top.current?.focus(), [f.ok]);
  if (f.ok)
    return (
      <div className="well mt-3 flex flex-wrap items-center gap-3 p-4">
        <p ref={top} tabIndex={-1} role="status" className="sans m-0 mr-auto inline-flex items-center gap-2 text-ui text-[var(--ok)]"><Check size={16} aria-hidden="true" /> {c('reportDone')}</p>
      </div>
    );
  return (
    <form action={f.run} key={f.round} className="well mt-3 p-4 sm:p-5">
      <input type="hidden" name="group" value={group} />
      <input type="hidden" name="post" value={post} />
      <p ref={top} tabIndex={-1} className="m-0 text-ui font-medium">{c('reportTitle')}</p>
      <p className="sans m-0 mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{c('reportHint')}</p>
      <fieldset className="m-0 mt-4 min-w-0 border-0 p-0">
        <legend className="sans mb-1 p-0 text-micro font-[550] text-[var(--ink-soft)]">{c('reportWhy')}</legend>
        {(Object.keys(REASONS) as (keyof typeof REASONS)[]).map((r) => (
          <label key={r} className="register-row sans text-ui">
            <input type="radio" name="reason" value={r} required defaultChecked={f.v('reason') === r} onChange={() => setWhy(r)} />
            {pick(REASONS[r], lang)}
          </label>
        ))}
      </fieldset>
      <p role="status" className="sans m-0 text-small font-medium leading-relaxed text-[var(--danger)]">{why === 'harm' && <span className="mt-2 block">{c('reportDanger')}</span>}</p>
      <label className="field mt-4"><span>{c('reportNote')}</span><textarea className="input !min-h-20" name="note" maxLength={LIMITS.note} defaultValue={f.v('note')} aria-describedby={f.describe} /></label>
      {f.error}
      <div className="flex flex-wrap gap-2"><Busy pending={f.pending}><Flag size={15} aria-hidden="true" /> {c('reportSend')}</Busy><Cancel lang={lang} close={close} /></div>
    </form>
  );
}

/** Hide a post or show it again, with the reason. Used under a post and in the reports queue. */
export function ModerateForm({ lang, post, hidden, close, autoFocus = false }: { lang: Lang; post: number; hidden: boolean; close?: () => void; autoFocus?: boolean }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const f = useForumForm(moderatePostAction, lang, close);
  return (
    <form action={f.run} key={f.round}>
      <input type="hidden" name="post" value={post} />
      <input type="hidden" name="do" value={hidden ? 'restore' : 'hide'} />
      <label className="field !mb-3"><span>{c('why')}</span><input className="input" name="reason" required maxLength={LIMITS.reason} autoFocus={autoFocus} defaultValue={f.v('reason')} autoComplete="off" aria-describedby={f.describe} /></label>
      {f.error}
      <div className="flex flex-wrap gap-2">
        <Busy pending={f.pending} className={hidden ? 'btn' : 'btn btn-danger'}>{hidden ? <RotateCcw size={15} aria-hidden="true" /> : <EyeOff size={15} aria-hidden="true" />} {hidden ? c('restoreYes') : c('hideYes')}</Busy>
        {close && <Cancel lang={lang} close={close} />}
      </div>
    </form>
  );
}

export function HandleForm({ lang, report }: { lang: Lang; report: number }) {
  const f = useForumForm(handleReportAction, lang);
  return (
    <form action={f.run}>
      <input type="hidden" name="report" value={report} />
      {f.error}
      <Busy pending={f.pending} className="btn btn-ghost"><Check size={15} aria-hidden="true" /> {pick(FORUM.qHandle, lang)}</Busy>
    </form>
  );
}

/** Delete one of your posts, from the list of everything you've posted. */
export function DeleteMine({ lang, post, label }: { lang: Lang; post: number; label: string }) {
  const [asking, setAsking] = useState(false);
  if (asking) return <DeleteForm lang={lang} post={post} close={() => setAsking(false)} />;
  return <button type="button" className={TOOL} onClick={() => setAsking(true)}><Trash2 size={14} aria-hidden="true" />{pick(FORUM.delete, lang)}<span className="sr-only"> {label}</span></button>;
}

export function DeleteAllLeft({ lang }: { lang: Lang }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const [asking, setAsking] = useState(false);
  const f = useForumForm(deleteLeftPostsAction, lang, () => document.querySelector<HTMLElement>('[data-forum-top]')?.focus());
  if (!asking) return <button type="button" className="btn btn-ghost min-h-11" onClick={() => setAsking(true)}><Trash2 size={15} aria-hidden="true" /> {c('mineDeleteAll')}</button>;
  return (
    <form action={f.run} className="confirm-pop well flex flex-wrap items-center gap-2 p-3 sm:p-4" role="group" aria-label={c('mineDeleteAllQ')}>
      <span className="sans mr-auto text-ui font-medium">{c('mineDeleteAllQ')}</span>
      {f.error}
      <Busy pending={f.pending} className="btn btn-danger" autoFocus>{c('deleteYes')}</Busy>
      <Cancel lang={lang} close={() => setAsking(false)} />
    </form>
  );
}
