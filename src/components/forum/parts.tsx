import Link from 'next/link';
import { ArrowRight, BookOpen, Eye, EyeOff, LifeBuoy, MessagesSquare } from 'lucide-react';
import { CRISIS } from '@/lib/crisis';
import { FORUM, newLabel } from '@/lib/forum-copy';
import { linkify } from '@/lib/forum-text';
import { describeItem } from '@/lib/describe-item';
import { pick, type Lang } from '@/lib/i18n';
import { lhref } from '@/lib/lang-url';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';
import type { ForumDoor } from '@/lib/forum';

export const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]?.toUpperCase() ?? '').join('') || '·';

/** What someone typed: React text with its line breaks, and web addresses as links. Never HTML. */
export function PlainText({ body, lang, className = '' }: { body: string; lang: Lang; className?: string }) {
  return (
    <p className={`m-0 whitespace-pre-wrap [overflow-wrap:anywhere] ${className}`} data-post-body>
      {linkify(body).map((p, i) =>
        p.href ? (
          <a key={i} href={p.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="underline underline-offset-2">
            {p.text}
            <span className="sr-only"> {pick(FORUM.newTab, lang)}</span>
          </a>
        ) : (
          p.text
        ),
      )}
    </p>
  );
}

/** The session or lesson a conversation is about, as a link to it. */
export function AboutItem({ itemKey, lang }: { itemKey: string; lang: Lang }) {
  const d = describeItem(itemKey, lang);
  return (
    <Link href={lhref(lang, d.href)} className="sans inline-flex min-h-11 items-center gap-2 text-small font-medium" data-forum-item>
      <BookOpen size={15} className="shrink-0" aria-hidden="true" /> <span><span className="sr-only">{pick(FORUM.about, lang)}: </span>{d.title}</span>
    </Link>
  );
}

/**
 * Who reads a post, said before anyone writes one, and where to take something private instead.
 * Same promises as Talk and the safeguarding page.
 */
export function WhoReads({ lang, open = false, className = '' }: { lang: Lang; /** Listed on its course's page, so strangers to the leader can join. */ open?: boolean; className?: string }) {
  const c = (k: keyof typeof FORUM) => pick(FORUM[k], lang);
  return (
    <section aria-labelledby="who-reads" className={`sans ${className}`} data-forum-who>
      <h2 id="who-reads" className="flex items-center gap-2 text-ui font-semibold"><Eye size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" /> {c('whoTitle')}</h2>
      <p className="m-0 mt-1.5 text-small leading-relaxed text-[var(--ink-soft)]">{c('who')} {open && <strong className="font-semibold text-[var(--ink)]" data-forum-open>{c('openGroup')} </strong>}{c('others')}</p>
      <p className="m-0 mt-2.5 text-small leading-relaxed text-[var(--ink-soft)]">{c('painful')} <Link href={lhref(lang, '/talk?topic=hurt')} className="font-medium underline underline-offset-2">{c('talk')}</Link>.</p>
      <p className="m-0 mt-2.5 text-small leading-relaxed text-[var(--ink-soft)]">{c('adults')} <Link href={lhref(lang, SAFEGUARDING_PATH)} className="font-medium underline underline-offset-2">{pick(SAFE_LINK, lang)}</Link>.</p>
    </section>
  );
}

/** The crisis lines on one strip, above the reply box. The full panel (CrisisHelp) sits above a new conversation. */
export function CrisisStrip({ lang }: { lang: Lang }) {
  const c = CRISIS[lang];
  return (
    <aside aria-label={c.title} className="sans rounded-control border border-[var(--rule)] bg-[var(--accent-soft)] px-4 py-3" data-crisis-help>
      <p className="m-0 flex items-start gap-2 text-small leading-relaxed text-[var(--ink-soft)]">
        <LifeBuoy size={16} className="mt-0.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
        <span><strong className="font-semibold text-[var(--ink)]">{c.title}</strong> {c.lead}</span>
      </p>
      <ul className="m-0 grid list-none p-0 pl-6 sm:flex sm:flex-wrap sm:gap-x-5">
        {c.lines.map((l) => (
          <li key={l.label}><a href={`tel:${l.tel}`} className="inline-flex min-h-11 min-w-11 flex-wrap items-center gap-x-2 py-1.5 text-small leading-snug"><b className="whitespace-nowrap">{l.number}</b> <span className="text-[var(--ink-soft)]">{l.label}</span></a></li>
        ))}
      </ul>
    </aside>
  );
}

/** The quiet box that stands where a deleted or hidden post was. */
export function Gone({ children }: { children: React.ReactNode }) {
  return <p className="well sans m-0 flex items-center gap-2.5 border-dashed px-4 py-3.5 text-small text-[var(--ink-soft)]" data-post-gone><EyeOff size={15} className="shrink-0 text-[var(--faint)]" aria-hidden="true" /> {children}</p>;
}

/** The way into each of someone's forums, with what's new: on /you. */
export function ForumDoors({ doors, lang, named }: { doors: ForumDoor[]; lang: Lang; named: boolean }) {
  if (!doors.length) return null;
  return (
    <ul className="m-0 mt-4 list-none space-y-2 p-0" data-forum-doors>
      {doors.map((d) => (
        <li key={d.id}>
          <Link href={lhref(lang, `/groups/${d.id}`)} className="well group flex min-h-12 items-center gap-3 px-3.5 py-2.5 text-[var(--ink)] transition-colors hover:!bg-[var(--glass-inner-hover)]">
            <MessagesSquare size={17} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
            <span className="min-w-0 flex-1 text-ui font-medium leading-snug group-hover:text-[var(--accent-ink)]">
              {pick(FORUM.forum, lang)}
              {named && <span className="sans block text-small font-normal text-[var(--ink-soft)] [overflow-wrap:anywhere]">{d.name}</span>}
            </span>
            {d.unread > 0 && <span className="pill pill-accent" data-unread={d.unread}>{newLabel(d.unread, lang)}</span>}
            <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** The forum's door on the leaders' group page. */
export function ForumCard({ groupId, unread, lang }: { groupId: number; unread: number; lang: Lang }) {
  return (
    <section className="paper p-5 sm:p-7" aria-labelledby="forum-h">
      <h2 id="forum-h" className="m-0 flex flex-wrap items-center gap-2 text-title font-medium">
        <MessagesSquare size={19} className="text-[var(--accent)]" aria-hidden="true" /> {pick(FORUM.forum, lang)}
        {unread > 0 && <span className="pill pill-accent" data-unread={unread}>{newLabel(unread, lang)}</span>}
      </h2>
      <p className="sans m-0 mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{pick(FORUM.openHint, lang)}</p>
      <Link href={lhref(lang, `/groups/${groupId}`)} className="btn btn-ghost mt-4 min-h-11" data-forum-link>{pick(FORUM.open, lang)} <ArrowRight size={15} aria-hidden="true" /></Link>
    </section>
  );
}
