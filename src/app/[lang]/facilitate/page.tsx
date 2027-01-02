import type { Metadata } from 'next';
import Link from 'next/link';
import { FIRST_NIGHT_HREF, FN } from '@/lib/first-night-copy';
import { requireFacilitator } from '@/lib/session';
import { canReadTalk } from '@/lib/auth';
import { noteOpened } from '@/lib/activity';
import { ACTIVITY_COPY } from '@/lib/activity-copy';
import { getDb } from '@/lib/db';
import { setRequestStatus, setRole } from '@/app/actions';
import { ResetLinkButton } from '@/components/reset-form';
import { getLang } from '@/lib/lang';
import { openReports } from '@/lib/forum';
import { FORUM } from '@/lib/forum-copy';
import { REPORTS_HREF } from '@/lib/forum-notify';
import { pick, t, type Lang } from '@/lib/i18n';
import { ArrowRight, BarChart3, GraduationCap, BookHeart, HeartHandshake, LayoutList, Flag, Footprints, Inbox, PencilLine, Route, ScrollText, Search, ShieldCheck, Sofa, Sunrise, Users, UsersRound, MessagesSquare } from 'lucide-react';
import { CLAUDE } from '@/lib/claude-copy';
import { DESK as SAFE_DESK, DESK_STEPS, SAFEGUARDING_PATH } from '@/lib/safeguarding';
import { GROUP_VERSION } from '@/lib/access';
import { IconTile, PageHeader, Stat } from '@/components/ui';
import { SUGGEST } from '@/lib/suggest-copy';
import { DESK } from '@/lib/desk-copy';
import { lhref } from '@/lib/lang-url';
import { stepKey, STEP_SETUP_PATH } from '@/lib/second-step';
import { stepStatus } from '@/lib/second-step-db';
import { STEP } from '@/lib/step-copy';
import { cleanCursor, cleanPeopleQuery, listUsers, stageCounts, type UserRow } from '@/lib/repo';
import { LEARNERS } from '@/lib/learner-copy';

const COPY = {
  conversations: { en: 'Conversations', es: 'Conversaciones', pt: 'Conversas' },
  intro: {
    en: 'People who asked to talk. Reply personally, from your own address, and mark each one when you have. These numbers are here so nobody waits too long for a reply. They aren’t a tally of decisions.',
    es: 'Personas que pidieron hablar. Responde en persona, desde tu propio correo, y marca cada una cuando lo hayas hecho. Estos números están aquí para que nadie espere demasiado una respuesta. No son un conteo de decisiones.',
    pt: 'Pessoas que pediram para conversar. Responda pessoalmente, do seu próprio endereço, e marque cada uma quando tiver respondido. Estes números estão aqui para que ninguém espere demais por uma resposta. Não são uma contagem de decisões.',
  },
  accounts: { en: 'Accounts', es: 'Cuentas', pt: 'Contas' },
  waiting: { en: 'Waiting for a reply', es: 'Esperan respuesta', pt: 'Aguardando resposta' },
  sayReady: { en: 'Say “ready to start”', es: 'Dicen «listo para empezar»', pt: 'Dizem “pronto para começar”' },
  sayFollowing: { en: 'Say “following”', es: 'Dicen «siguiéndolo»', pt: 'Dizem “seguindo”' },
  course: { en: 'Course', es: 'Curso', pt: 'Curso' },
  groups: { en: 'Groups →', es: 'Grupos →', pt: 'Grupos →' },
  guide: { en: 'Guide', es: 'Guía', pt: 'Guia' },
  measuresKicker: { en: 'Admin', es: 'Admin', pt: 'Admin' },
  measures: { en: 'Honest measures →', es: 'Medidas honestas →', pt: 'Medidas honestas →' },
  kit: { en: 'The group night kit →', es: 'Kit para la noche de grupo →', pt: 'Kit da noite de grupo →' },
  gospel: { en: 'The Gospel, Plainly →', es: 'El evangelio, en claro →', pt: 'O evangelho, com clareza →' },
  noMessages: { en: 'No messages yet.', es: 'Todavía no hay mensajes.', pt: 'Ainda não há mensagens.' },
  general: { en: 'general', es: 'general', pt: 'geral' },
  people: { en: 'People and roles', es: 'Personas y roles', pt: 'Pessoas e papéis' },
  rolesNote: {
    en: 'Facilitators can read the facilitator guides and run their own groups. Only admins read Talk messages and see which lessons someone has completed. Nobody can read anyone’s notes.',
    es: 'Los facilitadores pueden leer las guías para facilitadores y dirigir sus propios grupos. Solo los administradores leen los mensajes de Habla con alguien y ven qué lecciones completó cada persona. Nadie puede leer las notas de nadie.',
    pt: 'Facilitadores podem ler os guias do facilitador e conduzir seus próprios grupos. Só administradores leem as mensagens do Fale com alguém e veem quais lições cada pessoa concluiu. Ninguém pode ler as notas de ninguém.',
  },
  guides: { en: 'Guides and groups', es: 'Guías y grupos', pt: 'Guias e grupos' },
  facIntro: {
    en: 'Your groups and the guides for running a night. Messages people send through Talk go only to Irwin, so private stories stay private.',
    es: 'Tus grupos y las guías para dirigir una noche. Los mensajes que la gente envía por Habla con alguien le llegan solo a Irwin, para que las historias privadas sigan siendo privadas.',
    pt: 'Seus grupos e os guias para conduzir uma noite. As mensagens que as pessoas enviam pelo Fale com alguém vão só para o Irwin, para que histórias pessoais continuem privadas.',
  },
  safetyFirst: { en: 'check for safety first', es: 'primero revisa su seguridad', pt: 'primeiro veja se está em segurança' },
  waitingFor: { en: 'waiting', es: 'esperando', pt: 'aguardando' },
  name: { en: 'Name', es: 'Nombre', pt: 'Nome' },
  email: { en: 'Email', es: 'Correo', pt: 'E-mail' },
  role: { en: 'Role', es: 'Rol', pt: 'Papel' },
  actions: { en: 'Change role', es: 'Cambiar rol', pt: 'Mudar papel' },
  find: { en: 'Find a person by name or email', es: 'Busca a una persona por nombre o correo', pt: 'Encontre uma pessoa por nome ou e-mail' },
  search: { en: 'Search', es: 'Buscar', pt: 'Buscar' },
  everyone: { en: 'Show everyone', es: 'Ver a todos', pt: 'Ver todos' },
  noMatch: { en: 'Nobody matches that.', es: 'Nadie coincide con eso.', pt: 'Ninguém corresponde a isso.' },
  older: { en: 'Older accounts', es: 'Cuentas más antiguas', pt: 'Contas mais antigas' },
  newest: { en: 'Back to the newest', es: 'Volver a las más nuevas', pt: 'Voltar às mais novas' },
} satisfies Record<string, Record<Lang, string>>;

const STATUS = {
  new: { en: 'new', es: 'nueva', pt: 'nova' },
  replied: { en: 'replied', es: 'respondida', pt: 'respondida' },
  closed: { en: 'closed', es: 'cerrada', pt: 'fechada' },
};
const MARK = {
  new: { en: 'Mark new', es: 'Marcar nueva', pt: 'Marcar nova' },
  replied: { en: 'Mark replied', es: 'Marcar respondida', pt: 'Marcar respondida' },
  closed: { en: 'Mark closed', es: 'Marcar cerrada', pt: 'Marcar fechada' },
};
const ROLE = {
  learner: { en: 'learner', es: 'participante', pt: 'participante' },
  facilitator: { en: 'facilitator', es: 'facilitador', pt: 'facilitador' },
  admin: { en: 'admin', es: 'admin', pt: 'admin' },
};
const MAKE = { en: 'make', es: 'hacer', pt: 'tornar' };

export async function generateMetadata(): Promise<Metadata> {
  return { title: t('desk', await getLang()), robots: { index: false } };
}


interface Req { id: number; name: string; contact: string; topic: string; message: string; lang: string; status: string; created_at: Date; replied_at: Date | null }

/** Hours a message has waited without a reply. */
const hoursWaiting = (d: Date, now = Date.now()) => Math.max(0, Math.floor((now - new Date(d).getTime()) / 3_600_000));
const PINNED = new Set(['hurt', 'follow']);

export default async function Facilitate({ searchParams }: { searchParams: Promise<{ q?: string; after?: string }> }) {
  const me = await requireFacilitator();
  const lang = await getLang();
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const db = await getDb();
  const admin = canReadTalk(me);
  const params = await searchParams;
  const q = cleanPeopleQuery(params.q);
  const after = cleanCursor(params.after);
  // Talk messages and the stage counts are for admins only: a table leader might know, or be,
  // the person a message is about.
  const [requests, people, counts, reports, unprotected] = await Promise.all([
    admin
      ? db.query<Req>(`SELECT id, name, contact, topic, message, lang, status, created_at, replied_at FROM conversation_requests
                   ORDER BY (status = 'new') DESC, (status = 'new' AND topic IN ('hurt', 'follow')) DESC, created_at DESC LIMIT 100`)
      : Promise.resolve([] as Req[]),
    me.role === 'admin' ? listUsers(db, { q, cursor: after }) : Promise.resolve({ users: [] as UserRow[], next: null }),
    // Aggregate only. Individual stages are private to each person.
    admin ? stageCounts(db) : Promise.resolve({ users: 0, ready: 0, following: 0 }),
    openReports(db, me),
    // Ask only when they could do it now.
    admin && stepKey() ? stepStatus(db, me.id).then((s) => !s.on) : Promise.resolve(false),
    admin ? noteOpened(db, 'talk_opened', me.id) : Promise.resolve(),
  ]);
  const fmt = (d: Date) => new Date(d).toLocaleString({ en: 'en-US', es: 'es-MX', pt: 'pt-BR' }[lang], { dateStyle: 'medium', timeStyle: 'short' });

  const fresh = requests.filter((r) => r.status === 'new').length;
  const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '·';

  return (
    <div className="shell">
      <PageHeader kicker={t('desk', lang)} title={admin ? c('conversations') : c('guides')} dek={admin ? c('intro') : c('facIntro')}><p className="sans mt-4"><Link href={lhref(lang, FIRST_NIGHT_HREF)} className="inline-flex min-h-11 items-center text-ui font-medium" data-first-night>{pick(FN.deskLine, lang)} →</Link></p></PageHeader>

      {unprotected && (
        <section aria-labelledby="protect-h" className="paper mt-10 flex flex-wrap items-center gap-4 p-5 sm:px-7" data-second-step-ask>
          <IconTile><ShieldCheck size={19} /></IconTile>
          <div className="min-w-0 flex-1 basis-60">
            <h2 id="protect-h" className="text-ui font-medium">{pick(STEP.deskAsk, lang)}</h2>
            <p className="sans mt-0.5 text-small text-[var(--ink-soft)]">{pick(STEP.deskAskBody, lang)}</p>
          </div>
          <Link href={lhref(lang, STEP_SETUP_PATH)} className="btn min-h-11">{pick(STEP.setUp, lang)}</Link>
        </section>
      )}
      {admin && (
        <div className={`${unprotected ? 'mt-4' : 'mt-10'} grid gap-4 sm:grid-cols-2 lg:grid-cols-4`}>
          <Stat label={c('waiting')} value={fresh} icon={<Inbox size={19} />} />
          <Stat label={c('accounts')} value={counts.users} icon={<UsersRound size={19} />} />
          <Stat label={c('sayReady')} value={counts.ready} icon={<Sunrise size={19} />} />
          <Stat label={c('sayFollowing')} value={counts.following} icon={<Footprints size={19} />} />
        </div>
      )}
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Link href={lhref(lang, '/facilitate/groups')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]">
          <IconTile><Users size={19} /></IconTile>
          <span className="flex-1"><span className="kicker">{c('course')}</span><span className="block font-medium">{c('groups')}</span></span>
        </Link>
        <Link href={lhref(lang, '/facilitate/gospel-plainly')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]">
          <IconTile><BookHeart size={19} /></IconTile>
          <span className="flex-1"><span className="kicker">{c('guide')}</span><span className="block font-medium">{c('gospel')}</span></span>
        </Link>
        <Link href={lhref(lang, '/facilitate/group-kit')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]">
          <IconTile><Sofa size={19} /></IconTile>
          <span className="flex-1"><span className="kicker">{c('guide')}</span><span className="block font-medium">{c('kit')}</span></span>
        </Link>
        <Link href={lhref(lang, '/facilitate/pathway/overview')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]">
          <IconTile><Route size={19} /></IconTile>
          <span className="flex-1"><span className="kicker">{c('guide')}</span><span className="block font-medium">{pick(GROUP_VERSION, lang)} →</span></span>
        </Link>
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/measures')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]">
            <IconTile><BarChart3 size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{c('measuresKicker')}</span><span className="block font-medium">{c('measures')}</span></span>
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/suggestions')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-suggestions-link>
            <IconTile><PencilLine size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(SUGGEST.deskKicker, lang)}</span><span className="block font-medium">{pick(SUGGEST.deskLink, lang)}</span></span>
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, REPORTS_HREF)} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-forum-reports-link>
            <IconTile><Flag size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(FORUM.qKicker, lang)}</span><span className="block font-medium">{pick(FORUM.qTitle, lang)}</span></span>
            {reports > 0 && <span className="pill pill-danger">{pick(FORUM.qOpen, lang)}: {reports}</span>}
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/learners')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-learners-link>
            <IconTile><GraduationCap size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(LEARNERS.kicker, lang)}</span><span className="block font-medium">{pick(LEARNERS.link, lang)}</span></span>
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/content')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-content-desk-link>
            <IconTile><LayoutList size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(DESK.kicker, lang)}</span><span className="block font-medium">{pick(DESK.link, lang)}</span></span>
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/claude')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-claude-link>
            <IconTile><MessagesSquare size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(CLAUDE.kicker, lang)}</span><span className="block font-medium">{pick(CLAUDE.deskHint, lang)}</span></span>
          </Link>
        )}
        {me.role === 'admin' && (
          <Link href={lhref(lang, '/facilitate/activity')} className="paper lift flex items-center gap-4 p-5 text-[var(--ink)]" data-activity-link>
            <IconTile><ScrollText size={19} /></IconTile>
            <span className="flex-1"><span className="kicker">{pick(ACTIVITY_COPY.kicker, lang)}</span><span className="block font-medium">{pick(ACTIVITY_COPY.link, lang)}</span></span>
          </Link>
        )}
      </div>

      <section aria-labelledby="safe-h" className="paper relative mt-4 overflow-hidden p-5 sm:p-7">
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[var(--ok)] to-[var(--accent)]" />
        <div className="flex flex-wrap items-start gap-4">
          <IconTile><HeartHandshake size={19} /></IconTile>
          <div className="min-w-0 flex-1">
            <p className="kicker kicker-accent">{pick(SAFE_DESK.kicker, lang)}</p>
            <h2 id="safe-h" className="mt-1 text-title font-medium leading-snug">{pick(SAFE_DESK.title, lang)}</h2>
          </div>
        </div>
        <ol className="mt-5 grid list-none gap-x-8 gap-y-3 p-0 md:grid-cols-2">
          {DESK_STEPS.map((s, i) => (
            <li key={i} className="flex gap-3 text-ui leading-relaxed">
              <span className="mono pt-0.5 text-small text-[var(--accent-ink)]" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <span>{pick(s, lang)}</span>
            </li>
          ))}
        </ol>
        <p className="sans mt-5 flex flex-wrap gap-x-6 gap-y-2 text-small">
          <Link href={lhref(lang, SAFEGUARDING_PATH)} className="inline-flex min-h-11 items-center gap-1.5 font-medium">{pick(SAFE_DESK.more, lang)} <ArrowRight size={14} aria-hidden="true" /></Link>
          <Link href={lhref(lang, '/facilitate/group-kit')} className="inline-flex min-h-11 items-center gap-1.5">{pick(SAFE_DESK.kit, lang)}</Link>
        </p>
      </section>

      {admin && <ul className="mt-10 list-none space-y-4 p-0">
        {requests.length === 0 && (
          <li className="paper flex flex-col items-center gap-3 p-12 text-center text-[var(--ink-soft)]">
            <IconTile><Inbox size={19} /></IconTile>
            {c('noMessages')}
          </li>
        )}
        {requests.map((r) => (
          <li key={r.id} className={`paper relative overflow-hidden p-5 sm:p-6 ${r.status === 'new' ? '' : 'opacity-80'}`}>
            {r.status === 'new' && <span aria-hidden="true" className="absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-[var(--accent)] to-[var(--gold)]" />}
            <div className="flex flex-wrap items-start gap-4">
              <span className="sans grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--accent-soft)] text-micro font-semibold text-[var(--accent)]">{initials(r.name)}</span>
              <div className="min-w-0 flex-1">
                <p className="font-medium leading-snug">{r.name}</p>
                <p className="mono text-micro text-[var(--ink-soft)]">{r.contact}</p>
              </div>
              <div className="sans flex flex-wrap items-center gap-1.5">
                <span className={`pill ${r.status === 'new' ? 'pill-accent' : r.status === 'replied' ? 'pill-ok' : ''}`}>{pick(STATUS[r.status as keyof typeof STATUS], lang) || r.status}</span>
                {r.status === 'new' && (() => {
                  const h = hoursWaiting(r.created_at);
                  return <span className={`pill ${h >= 48 ? 'pill-danger' : h >= 24 ? 'pill-warn' : ''}`} data-age={h}>{c('waitingFor')} {h < 1 ? '<1h' : h < 24 ? `${h}h` : `${Math.floor(h / 24)}d ${h % 24}h`}</span>;
                })()}
                <span className={`pill ${PINNED.has(r.topic) ? 'pill-accent' : ''}`}>{r.topic || c('general')}</span>
                {r.topic === 'hurt' && r.status === 'new' && <Link href="/talk#crisis-help" className="pill pill-danger">{c('safetyFirst')}</Link>}
                <span className="pill uppercase">{r.lang}</span>
                <span className="text-micro text-[var(--faint)]">{fmt(r.created_at)}</span>
              </div>
            </div>
            <p className="well mt-4 whitespace-pre-line p-4 text-ui leading-relaxed">{r.message}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(['replied', 'closed', 'new'] as const)
                .filter((st) => st !== r.status)
                .map((st) => (
                  <form key={st} action={setRequestStatus.bind(null, r.id, st)}>
                    <button className="btn btn-ghost btn-sm">{pick(MARK[st], lang)}</button>
                  </form>
                ))}
            </div>
          </li>
        ))}
      </ul>}

      {admin && (
        <section className="paper mt-12 p-5 sm:p-7" aria-labelledby="people">
          <h2 id="people" className="flex items-center gap-2.5 text-title font-medium"><ShieldCheck size={19} className="text-[var(--accent)]" /> {c('people')}</h2>
          <p className="sans mt-1 text-small text-[var(--ink-soft)]">{c('rolesNote')}</p>
          <form action={`${lhref(lang, '/facilitate')}#people`} method="get" role="search" className="mt-5 flex flex-wrap items-end gap-3">
            <label className="field !mb-0 min-w-0 flex-1 basis-60">
              <span>{c('find')}</span>
              <input className="input" type="search" name="q" defaultValue={q} maxLength={120} autoComplete="off" />
            </label>
            <button className="btn btn-ghost" type="submit"><Search size={16} aria-hidden="true" /> {c('search')}</button>
            {(q || after) && <Link href={`${lhref(lang, '/facilitate')}#people`} className="sans inline-flex min-h-11 items-center text-small font-medium">{c('everyone')}</Link>}
          </form>
          {people.users.length === 0 && <p className="sans mt-4 text-small text-[var(--ink-soft)]" role="status">{c('noMatch')}</p>}
          {/* relative: the screen-reader-only labels inside are positioned, and would otherwise escape the scroller on phones. */}
          <div className="relative mt-5 overflow-x-auto">
            <table className="sans w-full border-collapse text-small">
              <thead>
                <tr className="text-left text-micro text-[var(--faint)]">
                  <th className="px-3 py-2 font-medium">{c('name')}</th>
                  <th className="px-3 py-2 font-medium">{c('email')}</th>
                  <th className="px-3 py-2 font-medium">{c('role')}</th>
                  <th className="px-3 py-2"><span className="sr-only">{c('actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {people.users.map((u) => (
                  <tr key={u.id} className="border-t border-[var(--rule)] hover:bg-[var(--glass-inner-hover)]">
                    <td className="px-3 py-2.5 font-medium"><Link href={lhref(lang, `/facilitate/learners/${u.id}`)} className="-my-2.5 inline-flex min-h-11 items-center" title={pick(LEARNERS.progressOf, lang)} data-person-progress>{u.name}</Link></td>
                    <td className="mono px-3 text-micro text-[var(--ink-soft)]">{u.email}</td>
                    <td className="px-3"><span className={`pill ${u.role === 'admin' ? 'pill-accent' : u.role === 'facilitator' ? 'pill-ok' : ''}`}>{pick(ROLE[u.role as keyof typeof ROLE], lang) || u.role}</span></td>
                    <td className="whitespace-nowrap px-3 text-right">
                      {u.id !== me.id &&
                        (['learner', 'facilitator', 'admin'] as const)
                          .filter((r) => r !== u.role)
                          .map((r) => (
                            <form key={r} action={setRole.bind(null, u.id, r)} className="inline">
                              <button className="ml-1 cursor-pointer rounded-full px-2.5 py-1 text-micro text-[var(--ink-soft)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]">{pick(MAKE, lang)} {pick(ROLE[r], lang)}</button>
                            </form>
                          ))}
                      {u.id !== me.id && <ResetLinkButton userId={u.id} lang={lang} />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {(people.next || after) && (
            <p className="sans mt-4 flex flex-wrap gap-x-5 gap-y-2 text-small">
              {after && <Link href={`${lhref(lang, '/facilitate')}${q ? `?q=${encodeURIComponent(q)}` : ''}#people`} className="inline-flex min-h-11 items-center font-medium">{c('newest')}</Link>}
              {people.next && <Link href={`${lhref(lang, '/facilitate')}?${new URLSearchParams({ ...(q ? { q } : {}), after: String(people.next) })}#people`} className="inline-flex min-h-11 items-center font-medium" data-people-next>{c('older')} →</Link>}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
