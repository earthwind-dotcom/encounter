import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { leaveCohortAction } from '@/app/actions';
import { SubmitButton } from '@/components/group-tools';
import { PageHeader } from '@/components/ui';
import { isCohortMember } from '@/lib/cohorts';
import { countMyPosts } from '@/lib/forum';
import { FORUM, fill } from '@/lib/forum-copy';
import { requireForum } from '@/lib/forum-page';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick } from '@/lib/i18n';

/** Leaving a group: what happens, and what to do with what you wrote in its forum. Works without JavaScript. */
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(FORUM.leaveKicker, await getLang()), robots: { index: false, follow: false } };
}

export default async function Leave({ params }: Props) {
  const { id: raw } = await params;
  const { user, db, access } = await requireForum(raw, `/groups/${raw}/leave`);
  const { group } = access;
  if (!(await isCohortMember(db, user.id, group.id))) notFound();
  const lang = await getLang();
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const n = await countMyPosts(db, user.id, group.id);
  const choice = (value: 'keep' | 'delete', label: string, hint: string) => (
    <label className="well relative flex cursor-pointer items-start gap-3 p-4 transition-colors hover:!bg-[var(--glass-inner-hover)] has-[:checked]:!border-[var(--accent)] has-[:checked]:!bg-[var(--accent-soft)] has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--accent)]">
      <input type="radio" name="posts" value={value} defaultChecked={value === 'keep'} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" />
      <span><span className="block font-medium leading-snug">{label}</span><span className="sans mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{hint}</span></span>
    </label>
  );
  return (
    <div className="shell pb-16">
      <div className="mx-auto max-w-[44rem]">
        <PageHeader kicker={c('leaveKicker')} title={fill(c('leaveTitle'), { group: group.name })} className="[overflow-wrap:anywhere]" />
        <ul className="m-0 mt-7 list-none space-y-2.5 p-0 leading-relaxed text-[var(--ink-soft)]">
          {([...(['leave1', 'leave2', 'leave3'] as const), ...(group.open_to_join ? [] : (['leaveCode'] as const))]).map((k) => <li key={k} className="flex gap-3"><span aria-hidden="true" className="mt-3 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" /> {c(k)}</li>)}
        </ul>
        <form action={leaveCohortAction.bind(null, group.id)} className="paper mt-8 p-5 sm:p-7" data-leave-form>
          {n > 0 ? (
            <fieldset className="m-0 min-w-0 border-0 p-0">
              <legend className="mb-4 p-0 text-title font-medium">{n === 1 ? c('leavePosts1') : fill(c('leavePostsN'), { n })}</legend>
              <div className="grid gap-3">
                {choice('keep', c('keepPosts'), c('keepHint'))}
                {choice('delete', c('dropPosts'), c('dropHint'))}
              </div>
            </fieldset>
          ) : (
            <input type="hidden" name="posts" value="keep" />
          )}
          <div className={`flex flex-wrap gap-2.5 ${n > 0 ? 'mt-6' : ''}`}>
            <SubmitButton className="btn btn-danger min-h-11"><LogOut size={16} aria-hidden="true" /> {c('leaveYes')}</SubmitButton>
            <Link href={lhref(lang, '/account#group')} className="btn btn-ghost min-h-11">{c('leaveNo')}</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
