import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { Check, ChevronDown, EyeOff, History, Plug, Quote } from 'lucide-react';
import { disconnectClaudeAction } from '@/app/claude-actions';
import { ClaudeUndo } from '@/components/claude-undo';
import { CopyLink } from '@/components/copy-link';
import { IconTile, PageHeader } from '@/components/ui';
import { CLAUDE, CLAUDE_DID } from '@/lib/claude-copy';
import { publicOrigin } from '@/lib/connector/http';
import { mcpUrl } from '@/lib/connector/oauth';
import { recentChanges } from '@/lib/connector/undo';
import { getDb } from '@/lib/db';
import { pick, t } from '@/lib/i18n';
import { getLang } from '@/lib/lang';
import { lhref } from '@/lib/lang-url';
import { requireUser } from '@/lib/session';

/**
 * Connect Claude, see what it changed, and undo it (docs/CLAUDE-CONNECTOR.md). Admins only, each with their own
 * connections and changes; anyone else gets a 404, the same as a page that doesn't exist.
 */
export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(CLAUDE.title, await getLang()), robots: { index: false } };
}

export default async function ClaudePage() {
  const me = await requireUser('/facilitate/claude');
  if (me.role !== 'admin') notFound();
  const lang = await getLang();
  const c = (k: keyof typeof CLAUDE) => pick(CLAUDE[k], lang);
  const url = mcpUrl(publicOrigin(await headers()));
  const db = await getDb();
  const [connections, changes] = await Promise.all([
    db.query<{ id: number; name: string; created_at: Date; last_used_at: Date | null }>(
      'SELECT id, name, created_at, last_used_at FROM claude_connections WHERE user_id = $1 AND revoked_at IS NULL AND refresh_expires_at > now() ORDER BY created_at DESC',
      [me.id],
    ),
    recentChanges(db, me.id, 25),
  ]);
  const when = (d: Date) => new Date(d).toLocaleString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: process.env.GROUP_TZ || 'America/Denver' });

  const steps = (
    <ol className="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-5 p-0">
      {[
        c('step1'),
        <>
          {c('step2')}
          <span className="well mt-3 flex flex-wrap items-center gap-3 p-3 pl-4">
            <code className="mono min-w-0 flex-1 basis-48 break-all text-small" data-connector-url>{url}</code>
            <CopyLink value={url} label={c('copy')} done={c('copied')} />
          </span>
        </>,
        c('step3'),
      ].map((step, i) => (
        <li key={i} className="flex gap-4">
          <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-small font-medium text-[var(--accent-ink)]">{i + 1}</span>
          <div className="min-w-0 flex-1 pt-0.5 text-ui leading-relaxed">{step}</div>
        </li>
      ))}
    </ol>
  );

  return (
    <div className="shell">
      <PageHeader crumb={{ href: lhref(lang, '/facilitate'), label: t('desk', lang) }} kicker={c('kicker')} title={c('title')} dek={c('dek')} />

      <div className="mt-10 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <section className="paper rise rise-1 !rounded-surface p-5 sm:p-8" aria-labelledby="connect-h">
            <div className="flex items-start gap-4">
              <IconTile>{connections.length ? <Check size={19} /> : <Plug size={19} />}</IconTile>
              <div className="min-w-0">
                <h2 id="connect-h" className="text-title font-medium leading-snug">{connections.length ? c('connected') : c('setUp')}</h2>
                <p className="sans mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{connections.length ? c('connectedHint') : c('setUpHint')}</p>
              </div>
            </div>
            {connections.length > 0 ? (
              <>
                <ul className="ruled m-0 mt-6 list-none p-0" data-claude-connections>
                  {connections.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                      <div className="min-w-0 flex-1 basis-40">
                        <p className="truncate text-ui font-medium">{x.name}</p>
                        <p className="sans text-micro text-[var(--ink-soft)]">{x.last_used_at ? `${c('lastUsed')} ${when(x.last_used_at)}` : `${c('since')} ${when(x.created_at)}`}</p>
                      </div>
                      <form action={disconnectClaudeAction}>
                        <input type="hidden" name="id" value={x.id} />
                        <button className="btn btn-ghost btn-sm min-h-11">{c('disconnect')}</button>
                      </form>
                    </li>
                  ))}
                </ul>
                <details className="group mt-3">
                  <summary className="sans inline-flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">
                    {c('another')} <ChevronDown size={15} aria-hidden="true" className="transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="pt-4">{steps}</div>
                </details>
              </>
            ) : (
              <div className="mt-7">{steps}</div>
            )}
          </section>

          <section className="rise rise-2 px-1 sm:px-8" aria-labelledby="try-h">
            <h2 id="try-h" className="kicker kicker-accent">{c('tryT')}</h2>
            <ul className="m-0 mt-4 list-none space-y-3 p-0">
              {[c('try1'), c('try2'), c('try3')].map((q) => (
                <li key={q} className="flex gap-3 text-body italic leading-snug text-[var(--ink-soft)]">
                  <Quote size={15} aria-hidden="true" className="mt-1 shrink-0 text-[var(--accent)]" /> {q}
                </li>
              ))}
            </ul>
          </section>

          <section className="well rise rise-2 flex gap-4 p-5 sm:px-8" aria-labelledby="private-h">
            <EyeOff size={19} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--ok)]" />
            <div className="min-w-0">
              <h2 id="private-h" className="text-ui font-medium">{c('privacyT')}</h2>
              <p className="sans mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{c('privacy')}</p>
              <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">{c('anthropic')}</p>
            </div>
          </section>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <section className="paper rise rise-2 !rounded-surface p-5 sm:p-8" aria-labelledby="changes-h">
            <div className="flex items-start gap-4">
              <IconTile><History size={19} /></IconTile>
              <div className="min-w-0">
                <h2 id="changes-h" className="text-title font-medium leading-snug">{c('changesT')}</h2>
                <p className="sans mt-1 text-small leading-relaxed text-[var(--ink-soft)]">{c('changesHint')}</p>
              </div>
            </div>
            {changes.length === 0 ? (
              <p className="well mt-6 p-6 text-center text-ui text-[var(--ink-soft)]">{c('noChanges')}</p>
            ) : (
              <ul className="ruled m-0 mt-6 list-none p-0" data-claude-changes>
                {changes.map((x) => {
                  const did = pick(CLAUDE_DID[x.tool as keyof typeof CLAUDE_DID], lang) || x.tool;
                  return (
                    <li key={x.change} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3" data-change={x.change} data-undone={x.undone ? 'yes' : 'no'}>
                      <div className="min-w-0 flex-1 basis-44">
                        <p className={`text-ui font-medium leading-snug ${x.undone ? 'text-[var(--ink-soft)] line-through' : ''}`}>{did}</p>
                        {x.subject && <p className="sans break-words text-small leading-snug text-[var(--ink-soft)]">{x.subject}</p>}
                        <p className="sans text-micro text-[var(--ink-soft)]"><time dateTime={new Date(x.at).toISOString()}>{when(x.at)}</time></p>
                      </div>
                      {x.undone ? <span className="pill">{c('undone')}</span> : <ClaudeUndo change={x.change} label={c('undo')} pendingLabel={c('undoing')} about={`${did}, ${x.subject}`} />}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
