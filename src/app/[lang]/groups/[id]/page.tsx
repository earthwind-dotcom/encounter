import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Lock, MessageSquarePlus, MessagesSquare } from 'lucide-react';
import { PageHeader } from '@/components/ui';
import { AboutItem, WhoReads, initials } from '@/components/forum/parts';
import { forumTitle, requireForum } from '@/lib/forum-page';
import { countMyPosts, listThreads } from '@/lib/forum';
import { FORUM, ago, fill, newLabel, replyLabel } from '@/lib/forum-copy';
import { excerpt, toId } from '@/lib/forum-text';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick } from '@/lib/i18n';

/** One group's forum: its conversations, the latest first. Who may open it is src/lib/forum.ts; everyone else gets a 404. */
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [lang, name] = await Promise.all([getLang(), forumTitle((await params).id)]);
  // A group this person can't open, real or not, gets the same plain title: never its name, and never a blank tab.
  return { title: name ? `${pick(FORUM.forum, lang)} · ${name}` : pick(FORUM.forum, lang), robots: { index: false, follow: false } };
}

export default async function Forum({ params, searchParams }: Props) {
  const { id: raw } = await params;
  const { user, db, access } = await requireForum(raw, `/groups/${raw}`);
  const lang = await getLang();
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const { group } = access;
  const page = toId((await searchParams).page) || 1;
  const [{ threads, pages }, mine] = await Promise.all([listThreads(db, access, user.id, page), countMyPosts(db, user.id, group.id)]);
  const base = `/groups/${group.id}`;
  const starters = [c('s1'), c('s2'), c('s3')];

  return (
    <div className="shell pb-16">
      <PageHeader crumb={{ href: lhref(lang, '/you'), label: c('yourPage') }} kicker={c('forum')} title={group.name} dek={c('dek')} />

      <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <section aria-labelledby="talks-h" className="min-w-0">
          {group.archived && <p className="well sans m-0 mb-5 flex gap-2.5 p-4 text-small leading-relaxed text-[var(--ink-soft)]"><Lock size={16} className="mt-0.5 shrink-0" aria-hidden="true" /> {c('archived')}</p>}
          {threads.length === 0 ? (
            <div className="paper tonight rise rise-1 p-6 sm:p-10" data-forum-empty>
              <span className="tonight-glow" aria-hidden="true" />
              <MessagesSquare size={30} strokeWidth={1.4} className="text-[var(--accent)]" aria-hidden="true" />
              <h2 id="talks-h" className="m-0 mt-4 text-heading font-medium leading-tight">{group.archived ? c('emptyArchived') : c('emptyTitle')}</h2>
              {!group.archived && (
                <>
                  <p className="m-0 mt-3 max-w-[46ch] leading-relaxed text-[var(--ink-soft)]">{c('emptyBody')}</p>
                  <ul className="ruled m-0 mt-7 list-none p-0">
                    {starters.map((s) => (
                      <li key={s}>
                        <Link href={lhref(lang, `${base}/new?title=${encodeURIComponent(s)}`)} className="group flex min-h-14 items-center justify-between gap-4 py-3 text-[var(--ink)]">
                          <span className="italic group-hover:text-[var(--accent-ink)]">{s}</span>
                          <ArrowRight size={17} aria-hidden="true" className="shrink-0 text-[var(--accent)] transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={lhref(lang, `${base}/new`)} className="btn mt-7 min-h-11"><MessageSquarePlus size={16} aria-hidden="true" /> {c('start')}</Link>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h2 id="talks-h" className="m-0 text-title font-medium">{c('conversations')}</h2>
                {!group.archived && <Link href={lhref(lang, `${base}/new`)} className="btn min-h-11"><MessageSquarePlus size={16} aria-hidden="true" /> {c('start')}</Link>}
              </div>
              <ul className="ruled m-0 mt-5 list-none p-0" data-forum-threads>
                {threads.map((t) => {
                  const title = t.title ?? (t.hidden ? c('hiddenTitle') : c('deletedTitle'));
                  return (
                    <li key={t.id} className="ruled-row relative grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 px-1 py-5 sm:px-3" data-thread={t.id}>
                      <span className="avatar mt-0.5 !h-10 !w-10" aria-hidden="true">{t.author && !(t.hidden && !t.title) ? initials(t.author) : <MessagesSquare size={16} />}</span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
                          <h3 className={`m-0 min-w-0 flex-1 basis-48 text-body leading-snug [overflow-wrap:anywhere] ${t.unread ? 'font-semibold' : 'font-medium'}`}>
                            <Link href={lhref(lang, `${base}/${t.id}`)} className={`text-[var(--ink)] after:absolute after:inset-0 after:content-[''] hover:text-[var(--accent-ink)] ${t.title ? '' : 'font-normal italic !text-[var(--ink-soft)]'}`}>{title}</Link>
                          </h3>
                          {t.unread > 0 && <span className="pill pill-accent mt-0.5" data-unread={t.unread}>{newLabel(t.unread, lang)}</span>}
                          {t.hidden && t.title && <span className="pill pill-warn mt-0.5">{c('qIsHidden')}</span>}
                        </div>
                        {t.body && <p className="m-0 mt-1 line-clamp-2 text-ui leading-relaxed text-[var(--ink-soft)] [overflow-wrap:anywhere]">{excerpt(t.body)}</p>}
                        {t.item_key && <div className="relative z-10 -mb-1.5 w-fit"><AboutItem itemKey={t.item_key} lang={lang} /></div>}
                        <p className="sans m-0 mt-2 text-small text-[var(--faint)] [overflow-wrap:anywhere]">
                          {[
                            t.author && !(t.hidden && !t.title) ? fill(c('startedBy'), { name: t.author }) : null,
                            replyLabel(t.replies, lang),
                            t.replies > 0 ? fill(c('lastBy'), { name: t.last_author, when: ago(t.last_at, lang) }) : ago(t.last_at, lang),
                          ].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {pages > 1 && (
                <nav className="sans mt-5 flex flex-wrap justify-between gap-3 text-small font-medium" aria-label={c('conversations')}>
                  {page > 1 ? <Link href={lhref(lang, `${base}?page=${Math.min(page, pages) - 1}`)} className="inline-flex min-h-11 items-center gap-1.5"><ArrowLeft size={15} aria-hidden="true" /> {c('newer')}</Link> : <span />}
                  {page < pages && <Link href={lhref(lang, `${base}?page=${page + 1}`)} className="inline-flex min-h-11 items-center gap-1.5">{c('older')} <ArrowRight size={15} aria-hidden="true" /></Link>}
                </nav>
              )}
            </>
          )}
        </section>

        <aside className="lg:sticky lg:top-28">
          <div className="well p-5"><WhoReads lang={lang} open={!!group.open_to_join} /></div>
          {mine > 0 && <Link href={lhref(lang, '/groups/posts')} className="sans mt-3 inline-flex min-h-11 items-center gap-1.5 px-1 text-small font-medium">{c('mine')} <ArrowRight size={14} aria-hidden="true" /></Link>}
        </aside>
      </div>
    </div>
  );
}
