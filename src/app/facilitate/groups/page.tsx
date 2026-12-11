import type { Metadata } from 'next';
import { requireGroupLeader } from '@/lib/session';
import { canFacilitate } from '@/lib/auth';
import { cohortSkips } from '@/lib/cohorts';
import { buildSchedule, formatClock, formatMeetingDate, nextMeeting, todayIn } from '@/lib/schedule';
import { getDb } from '@/lib/db';
import { cohortProgress, cohortsForFacilitator } from '@/lib/cohorts';
import { getSessions } from '@/lib/content';
import { archiveCohortAction } from '@/app/actions';
import { CreateCohortForm } from '@/components/cohort-forms';
import { getLang } from '@/lib/lang';
import { pick, t, type Lang } from '@/lib/i18n';
import { Archive, ArchiveRestore, ArrowRight, CalendarDays, Check, Users } from 'lucide-react';
import { IconTile, PageHeader } from '@/components/ui';
import { QrCode } from '@/components/qr-code';
import { CopyLink } from '@/components/copy-link';
import { joinUrl } from '@/lib/join';
import { siteUrl } from '@/lib/site';
import Link from 'next/link';
import { Printer } from 'lucide-react';

const COPY = {
  groups: { en: 'Groups', es: 'Grupos', pt: 'Grupos' },
  intro: {
    en: 'A group is a table working through the course together. Share the join link, or put the table card with its QR code on the table; people can also type the code on their own page. You’ll see which sessions each person has marked done, and you can keep a register of who came, which only the group’s leaders see, so you know who to check in with. You will never see their notes or where they are with following Jesus. That stays theirs.',
    es: 'Un grupo es una mesa que hace el curso junta. Comparte el enlace para unirse, o pon en la mesa la tarjeta con su código QR; también pueden escribir el código en su propia página. Verás qué sesiones marcó como hechas cada persona, y puedes llevar una lista de quién vino, que solo ven quienes dirigen el grupo, para saber con quién conviene hablar. Nunca verás sus notas ni dónde están en cuanto a seguir a Jesús. Eso es de ellos.',
    pt: 'Um grupo é uma mesa que faz o curso junta. Compartilhe o link para entrar, ou coloque na mesa o cartão com o código QR; as pessoas também podem digitar o código na própria página. Você verá quais sessões cada pessoa marcou como feitas, e pode manter uma lista de quem veio, que só quem conduz o grupo vê, para saber com quem conversar. Nunca verá as notas delas nem onde estão em relação a seguir Jesus. Isso é delas.',
  },
  none: { en: 'No groups yet.', es: 'Todavía no hay grupos.', pt: 'Ainda não há grupos.' },
  code: { en: 'Code', es: 'Código', pt: 'Código' },
  starts: { en: 'starts', es: 'empieza', pt: 'começa' },
  ledBy: { en: 'led by', es: 'dirigido por', pt: 'conduzido por' },
  empty: { en: 'Nobody has joined yet. Share the link or the table card at your first meal.', es: 'Nadie se ha unido todavía. Comparte el enlace o la tarjeta de mesa en la primera comida.', pt: 'Ninguém entrou ainda. Compartilhe o link ou o cartão de mesa na primeira refeição.' },
  invite: { en: 'Join link', es: 'Enlace para unirse', pt: 'Link para entrar' },
  inviteP: {
    en: 'Scan it or tap it to join. It shows the group’s name, your first name, and what you can and can’t see. Nothing else.',
    es: 'Se escanea o se toca para unirse. Muestra el nombre del grupo, tu nombre de pila y lo que puedes y no puedes ver. Nada más.',
    pt: 'Basta escanear ou tocar para entrar. Mostra o nome do grupo, seu primeiro nome e o que você pode e não pode ver. Nada mais.',
  },
  copy: { en: 'Copy link', es: 'Copiar enlace', pt: 'Copiar link' },
  copied: { en: 'Copied', es: 'Copiado', pt: 'Copiado' },
  card: { en: 'Print table card', es: 'Imprimir tarjeta de mesa', pt: 'Imprimir cartão de mesa' },
  qrLabel: { en: 'QR code for the join link', es: 'Código QR del enlace para unirse', pt: 'Código QR do link para entrar' },
  person: { en: 'Person', es: 'Persona', pt: 'Pessoa' },
  reopen: { en: 'Reopen group', es: 'Reabrir grupo', pt: 'Reabrir grupo' },
  archive: { en: 'Archive group', es: 'Archivar grupo', pt: 'Arquivar grupo' },
  done: { en: 'done', es: 'hecha', pt: 'feita' },
  open: { en: 'Tonight, attendance and schedule', es: 'Esta noche, asistencia y calendario', pt: 'Hoje à noite, presença e calendário' },
  nextUp: { en: 'Next: Session', es: 'Próxima: sesión', pt: 'Próximo: sessão' },
  coleads: { en: 'You co-lead this group', es: 'Eres colíder de este grupo', pt: 'Você é colíder deste grupo' },
} satisfies Record<string, Record<Lang, string>>;

export async function generateMetadata(): Promise<Metadata> {
  return { title: pick(COPY.groups, await getLang()), robots: { index: false } };
}


export default async function Groups() {
  const me = await requireGroupLeader();
  const db = await getDb();
  const cohorts = await cohortsForFacilitator(db, me);
  const progress = await Promise.all(cohorts.map((c) => cohortProgress(db, c.id)));
  const skips = await Promise.all(cohorts.map((c) => cohortSkips(db, c.id)));
  const today = todayIn();
  const lang = await getLang();
  const tx = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const sessions = getSessions(lang);

  return (
    <div className="shell">
      <PageHeader crumb={{ href: '/facilitate', label: t('desk', lang) }} kicker={tx('groups')} title={tx('groups')} dek={tx('intro')} />
      {canFacilitate(me) && <div className="mt-8"><CreateCohortForm lang={lang} /></div>}

      {cohorts.length === 0 && (
        <div className="paper mt-8 flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
          <IconTile><Users size={19} /></IconTile>
          {tx('none')}
        </div>
      )}
      {cohorts.map((c, i) => {
        const members = progress[i];
        const next = nextMeeting(buildSchedule({ startsOn: c.starts_on, weekday: c.meets_weekday, skips: skips[i], count: sessions.length }).meetings, today);
        const nextTitle = next ? sessions.find((s) => s.n === next.n)?.title : null;
        const pct = members.length ? Math.round((members.reduce((n, m) => n + m.done.length, 0) / (members.length * sessions.length)) * 100) : 0;
        return (
          <section key={c.id} className={`paper mt-6 p-5 sm:p-7 ${c.archived ? 'opacity-60' : ''}`} aria-labelledby={`g-${c.id}`}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 id={`g-${c.id}`} className="text-title font-medium leading-tight">{c.name}</h2>
                <p className="sans mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-[var(--ink-soft)]">
                  <span>{members.length} {members.length === 1 ? pick({ en: 'person', es: 'persona', pt: 'pessoa' }, lang) : pick({ en: 'people', es: 'personas', pt: 'pessoas' }, lang)}</span>
                  {c.starts_on && <span className="inline-flex items-center gap-1"><CalendarDays size={13} /> {pick(COPY.starts, lang)} {c.starts_on}</span>}
                  {me.role === 'admin' && c.facilitator_name && <span>{pick(COPY.ledBy, lang)} {c.facilitator_name}</span>}
                  {c.coleads && <span>{pick(COPY.coleads, lang)}</span>}
                </p>
                {next && !c.archived && (
                  <p className="sans mt-2 text-small font-medium text-[var(--accent-ink)]">
                    {pick(COPY.nextUp, lang)} {next.n}, {formatMeetingDate(next.date, lang)}{c.meets_at ? `, ${formatClock(c.meets_at, lang)}` : ''}{nextTitle ? ` · ${nextTitle}` : ''}
                  </p>
                )}
                <Link href={`/facilitate/groups/${c.id}`} className="btn btn-sm mt-3 min-h-11">{pick(COPY.open, lang)} <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
              <div className="well flex items-center gap-3 px-4 py-2.5">
                <span className="kicker">{tx('code')}</span>
                <span className="mono text-body font-medium tracking-[.25em] text-[var(--accent)]">{c.code}</span>
              </div>
            </div>
            {!c.archived && (
              <div className="well mt-5 grid items-center gap-4 p-4 sm:grid-cols-[auto_1fr] sm:gap-6">
                <QrCode value={joinUrl(siteUrl(), c.code)} label={`${pick(COPY.qrLabel, lang)}: ${c.name}`} className="h-28 w-28 rounded-[10px] ring-1 ring-[var(--rule)]" />
                <div className="min-w-0">
                  <p className="kicker">{pick(COPY.invite, lang)}</p>
                  <p className="mono mt-1.5 break-all text-small text-[var(--ink)]">{joinUrl(siteUrl(), c.code)}</p>
                  <p className="sans mt-1.5 text-small leading-snug text-[var(--ink-soft)]">{pick(COPY.inviteP, lang)}</p>
                  <p className="mt-3 flex flex-wrap gap-2">
                    <CopyLink value={joinUrl(siteUrl(), c.code)} label={pick(COPY.copy, lang)} done={pick(COPY.copied, lang)} />
                    <Link href={`/facilitate/groups/${c.id}/card`} className="btn btn-ghost btn-sm"><Printer size={14} aria-hidden="true" /> {pick(COPY.card, lang)}</Link>
                  </p>
                </div>
              </div>
            )}
            {members.length === 0 ? (
              <p className="well mt-5 p-4 text-ui text-[var(--ink-soft)]">{pick(COPY.empty, lang)}</p>
            ) : (
              <>
                <div className="mt-5 flex items-center gap-3">
                  <div className="bar flex-1"><span style={{ width: `${pct}%` }} /></div>
                  <span className="sans text-micro font-medium text-[var(--ink-soft)]">{pct}%</span>
                </div>
                <div className="well mt-4 overflow-x-auto p-2">
                  <table className="sans w-full border-collapse text-small">
                    <thead>
                      <tr>
                        <th className="px-3 py-2 text-left text-micro font-medium text-[var(--faint)]">{pick(COPY.person, lang)}</th>
                        {sessions.map((s) => (
                          <th key={s.n} className="w-9 text-center text-micro font-medium text-[var(--faint)]" title={s.title}>{s.n}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {members.map((m) => (
                        <tr key={m.user_id} className="border-t border-[var(--rule)]">
                          <td className="whitespace-nowrap px-3 py-2.5 font-medium">{m.name}</td>
                          {sessions.map((s) => (
                            <td key={s.n} className="text-center">
                              {m.done.includes(s.n) ? (
                                <span role="img" className="mx-auto grid h-6 w-6 place-items-center rounded-md bg-[var(--ok)] text-[var(--paper)]" aria-label={`${t('session', lang)} ${s.n}: ${pick(COPY.done, lang)}`}><Check size={13} strokeWidth={3} /></span>
                              ) : (
                                <span className="mx-auto block h-6 w-6 rounded-md bg-[var(--glass-inner-2)] ring-1 ring-inset ring-[var(--rule)]" />
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            <form action={archiveCohortAction.bind(null, c.id, !c.archived)} className="mt-4">
              <button className="btn btn-ghost btn-sm">{c.archived ? <ArchiveRestore size={14} /> : <Archive size={14} />} {c.archived ? pick(COPY.reopen, lang) : pick(COPY.archive, lang)}</button>
            </form>
          </section>
        );
      })}
    </div>
  );
}
