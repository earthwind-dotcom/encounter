import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Lock } from 'lucide-react';
import { AboutItem, CrisisStrip, Gone, PlainText, WhoReads, initials } from '@/components/forum/parts';
import { MarkRead, PostTools, ReplyForm } from '@/components/forum/forms';
import { requireForum } from '@/lib/forum-page';
import { MAX_REPLIES, getThread, type PostRow } from '@/lib/forum';
import { FORUM, ago, fill, replyLabel } from '@/lib/forum-copy';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick } from '@/lib/i18n';

/** One conversation. Nothing about it, its title included, is worked out before the group check. */
type Props = { params: Promise<{ id: string; thread: string }> };

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(FORUM.forum, await getLang()), robots: { index: false, follow: false } };
}

export default async function Thread({ params }: Props) {
  const { id: raw, thread: rawThread } = await params;
  const { user, db, access } = await requireForum(raw, `/groups/${raw}/${rawThread}`);
  const thread = await getThread(db, access, user.id, /^\d+$/.test(rawThread) ? Number(rawThread) : 0);
  if (!thread) notFound();
  const { group } = access;
  const lang = await getLang();
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const admin = access.role === 'admin';
  const opening = thread.posts.find((p) => p.opening) ?? null;
  const replies = thread.posts.filter((p) => !p.opening);
  const last = thread.posts.reduce((n, p) => Math.max(n, p.id), 0);
  const title = opening?.title ?? (opening?.hidden ? c('hiddenTitle') : c('deletedTitle'));

  const card = (p: PostRow) => {
    const mine = p.user_id === user.id;
    const when = ago(p.created_at, lang);
    return (
      <article id={`post-${p.id}`} className="scroll-mt-28" data-post={p.id} aria-label={fill(c('by'), { name: p.author, when })}>
        <header className="sans flex flex-wrap items-center gap-x-2.5 gap-y-1 text-small text-[var(--faint)]">
          <span className="text-ui font-semibold text-[var(--ink)] [overflow-wrap:anywhere]">{p.author}</span>
          {mine && <span className="pill">{c('you')}</span>}
          {p.badge && <span className="pill pill-ok">{c(p.badge)}</span>}
          <span><time dateTime={new Date(p.created_at).toISOString()}>{when}</time>{p.edited_at && ` · ${c('edited')}`}</span>
          {p.unread && <span className="pill pill-accent">{c('new')}</span>}
        </header>
        <PostTools
          key={`${p.id}-${p.hidden}`}
          lang={lang}
          group={group.id}
          post={{ id: p.id, title: p.title, body: p.body ?? '' }}
          can={{ edit: mine && !p.hidden && !group.archived, delete: mine, report: !mine && !p.hidden, moderate: admin }}
          hidden={p.hidden}
          reported={p.reported}
          label={fill(c('by'), { name: p.author, when })}
        >
          <div className="mt-2">
            {p.hidden && <Gone>{admin ? c('hiddenAdmin') : c('hidden')}</Gone>}
            {p.body !== null && <PlainText body={p.body} lang={lang} className={`leading-relaxed ${p.opening ? '' : 'text-[1.0625rem]'} ${p.hidden ? 'mt-3 opacity-80' : ''}`} />}
          </div>
        </PostTools>
      </article>
    );
  };

  return (
    <div className="shell pb-16">
      {thread.posts.some((p) => p.unread) && <MarkRead group={group.id} thread={thread.id} last={last} />}
      <div className="mx-auto max-w-[46rem]">
        <header className="pt-12 sm:pt-16">
          <p className="kicker m-0 flex flex-wrap items-center gap-2">
            <Link href={lhref(lang, `/groups/${group.id}`)} className="kicker kicker-accent inline-flex min-h-11 items-center hover:text-[var(--ink)] [overflow-wrap:anywhere]">{group.name}</Link>
            <span className="whitespace-nowrap max-sm:hidden"><span aria-hidden="true" className="mr-2 text-[var(--rule-strong)]">/</span>{c('forum')}</span>
          </p>
          <h1 tabIndex={-1} data-forum-top className={`m-0 mt-2 text-balance text-[clamp(1.75rem,1.3rem+1.9vw,2.75rem)] font-medium leading-[1.12] tracking-[-.018em] [overflow-wrap:anywhere] ${opening?.title ? '' : 'italic text-[var(--ink-soft)]'}`}>{title}</h1>
          {thread.item_key && <div className="mt-2"><AboutItem itemKey={thread.item_key} lang={lang} /></div>}
        </header>

        <div className="paper mt-6 p-5 sm:p-8">
          {opening ? (
            <div className="grid gap-x-4 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)]">
              <span className="hidden sm:block" aria-hidden="true"><span className="avatar !h-11 !w-11">{initials(opening.author)}</span></span>
              <div className="min-w-0">{card(opening)}</div>
            </div>
          ) : (
            <Gone>{c('deleted')}</Gone>
          )}
        </div>

        <h2 className="kicker m-0 mb-1 mt-10">{replies.length ? replyLabel(replies.length, lang) : c('noReplies')}</h2>
        {replies.length > 0 && (
          <ol className="m-0 list-none p-0" data-forum-replies>
            {replies.map((p) => (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-t border-[var(--rule)] py-5 first:border-t-0">
                <span className="avatar !h-9 !w-9" aria-hidden="true">{initials(p.author)}</span>
                {card(p)}
              </li>
            ))}
          </ol>
        )}

        {group.archived || replies.length >= MAX_REPLIES ? (
          <p className="well sans m-0 mt-6 flex gap-2.5 p-4 text-small leading-relaxed text-[var(--ink-soft)]"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {group.archived ? c('archived') : c('full')}</p>
        ) : (
          <div className="paper mt-6 grid gap-5 p-5 sm:p-8" id="reply">
            <CrisisStrip lang={lang} />
            <WhoReads lang={lang} open={!!group.open_to_join} />
            <div className="border-t border-[var(--rule)] pt-5"><ReplyForm lang={lang} group={group.id} thread={thread.id} /></div>
          </div>
        )}
      </div>
    </div>
  );
}
