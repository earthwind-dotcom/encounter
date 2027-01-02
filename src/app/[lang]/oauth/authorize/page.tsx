import type { Metadata } from 'next';
import Link from 'next/link';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { EyeOff, LayoutDashboard, PencilLine, Undo2 } from 'lucide-react';
import { AuthShell } from '@/components/auth-shell';
import { CLAUDE } from '@/lib/claude-copy';
import { publicOrigin } from '@/lib/connector/http';
import { checkAuthorize } from '@/lib/connector/oauth';
import { CONNECT_PATH, pendingRequest, requestKey } from '@/lib/connector/pending';
import { getDb } from '@/lib/db';
import { pick } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { askAgain } from '@/lib/ask-again';
import { requireUser } from '@/lib/session';

/**
 * The yes-or-no page Claude sends an admin to. Signing in (with a password or Google) comes back here, and the
 * request waits in a cookie meanwhile (src/lib/connector/pending.ts). Anyone else is told, kindly, that it isn't
 * for them, and no code is ever made: the answer (api/oauth/decision) checks the role again.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(CLAUDE.connectTitle, await getLang()), robots: { index: false } };
}

export default async function Authorize() {
  const user = await requireUser(CONNECT_PATH);
  const lang = await getLang();
  const c = (k: keyof typeof CLAUDE) => pick(CLAUDE[k], lang);
  const stop = (title: string, why: string) => (
    <AuthShell title={title} intro={title === c('stopTitle') ? c('nothingShared') : undefined}>
      <p className="mt-6 text-ui leading-relaxed lg:mt-0">{why}</p>
      <Link href={lhref(lang, '/')} className="btn mt-6 min-h-11 w-full">{c('home')}</Link>
    </AuthShell>
  );
  if (user.role !== 'admin') return stop(c('notAdminTitle'), c('notAdmin'));
  const pending = await pendingRequest();
  if (!pending) return stop(c('stopTitle'), c('expired'));
  const check = await checkAuthorize(await getDb(), pending, publicOrigin(await headers()));
  if ('back' in check) redirect(check.back);
  // Connecting Claude lasts for weeks, so it's asked of someone who has just said who they are.
  if ('ok' in check) await askAgain(CONNECT_PATH);
  if ('fatal' in check) return stop(c('stopTitle'), c(check.fatal === 'unknown_client' ? 'unknownApp' : 'badAddress'));

  const rows = [
    { icon: LayoutDashboard, title: c('seeT'), body: c('see') },
    { icon: PencilLine, title: c('changeT'), body: c('change') },
    { icon: Undo2, title: c('undoT'), body: c('undoBody') },
    { icon: EyeOff, title: c('neverT'), body: c('never'), never: true },
  ];
  return (
    <AuthShell title={c('connectTitle')} intro={c('connectIntro')}>
      <ul className="m-0 mt-7 list-none space-y-5 p-0 lg:mt-0">
        {rows.map(({ icon: Icon, title, body, never }) => (
          <li key={title} className={`flex gap-4 ${never ? 'border-t border-[var(--rule)] pt-5' : ''}`}>
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${never ? 'bg-[var(--ok-soft)] text-[var(--ok)]' : 'bg-[var(--accent-soft)] text-[var(--accent-ink)]'}`}><Icon size={18} aria-hidden="true" /></span>
            <span className="min-w-0">
              <span className="block text-ui font-medium leading-snug">{title}</span>
              <span className="sans mt-1 block text-small leading-relaxed text-[var(--ink-soft)]">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <form method="post" action="/api/oauth/decision" className="mt-8 grid gap-2.5">
        <input type="hidden" name="request" value={requestKey(pending)} />
        <button name="decision" value="allow" className="btn min-h-12 w-full">{c('allow')}</button>
        <button name="decision" value="deny" className="btn btn-ghost min-h-12 w-full">{c('deny')}</button>
      </form>
      <p className="sans mt-5 text-micro leading-relaxed text-[var(--ink-soft)]">{c('anthropic')}</p>
      <p className="sans mt-3 break-words text-micro leading-relaxed text-[var(--ink-soft)]">
        {c('signedInAs')} <strong className="font-medium text-[var(--ink)]">{user.email}</strong>. {c('backTo')} <strong className="font-medium text-[var(--ink)]">{new URL(check.ok.redirectUri).host}</strong>.
      </p>
    </AuthShell>
  );
}
