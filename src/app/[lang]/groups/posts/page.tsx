import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, PencilLine } from 'lucide-react';
import { IconTile } from '@/components/ui';
import { DeleteAllLeft, DeleteMine } from '@/components/forum/forms';
import { PlainText } from '@/components/forum/parts';
import { getDb } from '@/lib/db';
import { myPosts, type MyPost } from '@/lib/forum';
import { FORUM, ago, fill } from '@/lib/forum-copy';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { pick } from '@/lib/i18n';
import { requireUser } from '@/lib/session';

/**
 * Everything the reader has posted in any group's forum. It's the way back to words left in a group
 * they've since left or been taken out of: they can delete them here, though the forum itself is shut.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(FORUM.mine, await getLang()), robots: { index: false, follow: false } };
}

export default async function MyForumPosts() {
  const user = await requireUser('/groups/posts');
  const lang = await getLang();
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  const posts = await myPosts(await getDb(), user);
  const left = posts.filter((p) => !p.group_id);
  const groups = [...new Map(posts.filter((p) => p.group_id).map((p) => [p.group_id, p.group!])).entries()];
  const list = (items: MyPost[]) => (
    <ul className="ruled m-0 mt-4 list-none p-0">
      {items.map((p) => (
        <li key={p.id} className="py-5" data-my-post={p.id}>
          {p.title && <p className="m-0 mb-1 font-medium leading-snug [overflow-wrap:anywhere]">{p.title}</p>}
          <PlainText body={p.body} lang={lang} className="text-ui leading-relaxed text-[var(--ink-soft)]" />
          <p className="sans m-0 mt-2 text-small text-[var(--faint)]">{ago(p.created_at, lang)}{p.hidden && ` · ${c('mineHidden')}`}</p>
          <div className="-ml-2.5 mt-1 flex flex-wrap items-center gap-x-2">
            {p.group_id && <Link href={lhref(lang, `/groups/${p.group_id}/${p.thread_id}#post-${p.id}`)} className="sans inline-flex min-h-11 items-center gap-1.5 px-2.5 text-small font-medium">{c('mineOpen')} <ArrowRight size={14} aria-hidden="true" /></Link>}
            <DeleteMine lang={lang} post={p.id} label={fill(c('by'), { name: c('you'), when: ago(p.created_at, lang) })} />
          </div>
        </li>
      ))}
    </ul>
  );
  return (
    <div className="shell pb-16">
      <div className="mx-auto max-w-[46rem]">
        <header className="pt-12 sm:pt-16">
          <p className="kicker m-0"><Link href={lhref(lang, '/you')} className="kicker kicker-accent inline-flex min-h-11 items-center hover:text-[var(--ink)]">{c('yourPage')}</Link></p>
          <h1 tabIndex={-1} data-forum-top className="page-title m-0 mt-2">{c('mine')}</h1>
          <p className="dek mt-5">{c('mineDek')}</p>
        </header>
        {posts.length === 0 && <div className="paper mt-9 flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]"><IconTile><PencilLine size={19} aria-hidden="true" /></IconTile>{c('mineNone')}</div>}
        {left.length > 0 && (
          <section className="paper mt-9 p-5 sm:p-8" aria-labelledby="left-h" data-left-posts>
            <h2 id="left-h" className="m-0 text-title font-medium">{c('mineLeft')}</h2>
            <p className="sans m-0 mt-2 mb-4 max-w-[58ch] text-small leading-relaxed text-[var(--ink-soft)]">{c('mineLeftHint')}</p>
            {left.length > 1 && <DeleteAllLeft lang={lang} />}
            {list(left)}
          </section>
        )}
        {groups.map(([id, name]) => (
          <section key={id} className="mt-10" aria-labelledby={`g-${id}`}>
            <h2 id={`g-${id}`} className="m-0 text-title font-medium [overflow-wrap:anywhere]">{name}</h2>
            {list(posts.filter((p) => p.group_id === id))}
          </section>
        ))}
      </div>
    </div>
  );
}
