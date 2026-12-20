import Link from 'next/link';
import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarDays, CheckCircle2, ShieldCheck, UserRound, Users } from 'lucide-react';
import { getDb } from '@/lib/db';
import { throttle } from '@/lib/auth';
import { getCurrentUser } from '@/lib/session';
import { cohortInvite, isCohortMember, normalizeCode } from '@/lib/cohorts';
import { groupPrivacy, joinPath } from '@/lib/join';
import { groupUnits } from '@/lib/group-units';
import { GROUP_COURSES, isStudyCourse, kindOf } from '@/lib/group-course';
import { TRACK_META } from '@/lib/study-tracks';
import { joinClientIp } from '@/lib/not-found-route';
import { SAFE_LINK, SAFEGUARDING_PATH } from '@/lib/safeguarding';
import { signupHref } from '@/lib/access';
import { getLang } from '@/lib/lang';
import { pick, type Lang } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { JoinLinkForm } from '@/components/cohort-forms';
import { Mark } from '@/components/site-header';
import { lhref } from '@/lib/lang-url';

/**
 * /join/CODE: the link (and QR code) a table leader shares on night one. Anyone can open it and
 * see the group's name, its start date, the leader's first name and exactly what the leader will
 * see. Signed out, it goes through sign-up or sign-in and comes back here; signed in, joining is
 * one tap. Joining shares something with the leader, so it is always a tap, never automatic.
 * Unknown codes count toward the same per-IP limit as typing a wrong code on the account page.
 */

const C = {
  kicker: { en: 'You’re invited to a group', es: 'Te invitan a un grupo', pt: 'Você foi convidado para um grupo' },
  ledBy: { en: 'Led by', es: 'Dirige', pt: 'Conduzido por' },
  starts: { en: 'Starts', es: 'Empieza', pt: 'Começa' },
  what: {
    en: 'Encounter is a free course in {sessions} sessions: an honest look at who Jesus was, read together around a table. Questions welcome, doubts too.',
    es: 'Encounter es un curso gratis de {sessions} sesiones: una mirada honesta a quién fue Jesús, leída en grupo alrededor de una mesa. Las preguntas son bienvenidas, y las dudas también.',
    pt: 'Encounter é um curso grátis de {sessions} sessões: um olhar honesto sobre quem Jesus foi, lido em grupo ao redor de uma mesa. Perguntas são bem-vindas, dúvidas também.',
  },
  whatStudy: {
    en: 'This group is working through On Its Own Terms, a free course on reading a passage of the Bible slowly and for yourself: observe, investigate, interpret, reflect. You don’t need to know the Bible already.',
    es: 'Este grupo está haciendo En sus propios términos, un curso gratis para leer un pasaje de la Biblia despacio y por tu cuenta: observar, investigar, interpretar, reflexionar. No necesitas conocer la Biblia de antemano.',
    pt: 'Este grupo está fazendo Nos termos dela, um curso grátis para ler uma passagem da Bíblia devagar e por conta própria: observar, investigar, interpretar, refletir. Você não precisa conhecer a Bíblia antes.',
  },
  whatKind: {
    en: 'This group is working through {name}, a free course on {reading}. It uses the four steps from On Its Own Terms (observe, investigate, interpret, reflect), so a look at that course first will help. Joining opens every lesson for you.',
    es: 'Este grupo está haciendo {name}, un curso gratis para {reading}. Usa los cuatro pasos de En sus propios términos (observar, investigar, interpretar, reflexionar), así que ayuda darle antes una mirada a ese curso. Al unirte se te abren todas las lecciones.',
    pt: 'Este grupo está fazendo {name}, um curso grátis para {reading}. Ele usa os quatro passos de Nos termos dela (observar, investigar, interpretar, refletir), então ajuda dar uma olhada nesse curso antes. Ao entrar, todas as lições se abrem para você.',
  },
  joinedPStudy: {
    en: 'Your leader will see you on the group’s page. Start with Lesson 1 before the first night, or come as you are.',
    es: 'Quien dirige te verá en la página del grupo. Empieza con la Lección 1 antes de la primera noche, o ven tal como estás.',
    pt: 'Quem conduz verá você na página do grupo. Comece pela Lição 1 antes da primeira noite, ou venha como está.',
  },
  startStudy: { en: 'Start Lesson 1', es: 'Empezar la Lección 1', pt: 'Começar a Lição 1' },
  privacyTitle: { en: 'What your leader sees', es: 'Lo que ve quien dirige', pt: 'O que quem conduz vê' },
  privacyLink: { en: 'The full privacy notice', es: 'El aviso de privacidad completo', pt: 'O aviso de privacidade completo' },
  join: { en: 'Join this group', es: 'Unirme a este grupo', pt: 'Entrar neste grupo' },
  signedInAs: { en: 'Signed in as', es: 'Entraste como', pt: 'Conectado como' },
  create: { en: 'Create a free account', es: 'Crear una cuenta gratis', pt: 'Criar uma conta grátis' },
  signIn: { en: 'I have an account', es: 'Ya tengo cuenta', pt: 'Já tenho conta' },
  afterSignUp: {
    en: 'It takes a minute. You’ll come straight back here to join.',
    es: 'Toma un minuto. Volverás directo aquí para unirte.',
    pt: 'Leva um minuto. Você volta direto para cá para entrar.',
  },
  joined: { en: 'You’re in.', es: 'Ya estás dentro.', pt: 'Você está dentro.' },
  already: { en: 'You’re already in this group.', es: 'Ya estás en este grupo.', pt: 'Você já está neste grupo.' },
  joinedP: {
    en: 'Your leader will see you on the group’s page. Start with Session 1 before the first night, or come as you are.',
    es: 'Quien dirige te verá en la página del grupo. Empieza con la Sesión 1 antes de la primera noche, o ven tal como estás.',
    pt: 'Quem conduz verá você na página do grupo. Comece pela Sessão 1 antes da primeira noite, ou venha como está.',
  },
  start: { en: 'Start Session 1', es: 'Empezar la Sesión 1', pt: 'Começar a Sessão 1' },
  home: { en: 'Your home', es: 'Tu inicio', pt: 'Seu início' },
  slow: { en: 'Too many tries', es: 'Demasiados intentos', pt: 'Tentativas demais' },
  slowP: {
    en: 'This connection has tried several group links that didn’t work. Please wait a few minutes and try again, or check the code with your leader.',
    es: 'Esta conexión probó varios enlaces de grupo que no funcionaron. Espera unos minutos y vuelve a intentarlo, o revisa el código con quien dirige.',
    pt: 'Esta conexão tentou vários links de grupo que não funcionaram. Espere alguns minutos e tente de novo, ou confira o código com quem conduz.',
  },
} satisfies Record<string, Record<Lang, string>>;

const LOCALE: Record<Lang, string> = { en: 'en-US', es: 'es-MX', pt: 'pt-BR' };
const longDate = (iso: string, lang: Lang) => new Intl.DateTimeFormat(LOCALE[lang], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

// The same address the proxy's 404 check throttles on (src/lib/not-found-route.ts).
const clientIp = async () => joinClientIp(await headers());

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  return { title: pick({ en: 'Join a group', es: 'Unirse a un grupo', pt: 'Entrar em um grupo' }, lang), robots: { index: false } };
}

export default async function JoinPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ joined?: string }> }) {
  const [{ code: raw }, { joined }, lang, user] = await Promise.all([params, searchParams, getLang(), getCurrentUser()]);
  const tx = (k: keyof typeof C) => pick(C[k], lang);
  const ip = await clientIp();

  if (throttle.isBlocked(ip, 'join')) {
    return (
      <div className="shell max-w-2xl pt-16">
        <div className="paper rise rounded-surface p-8 text-center sm:p-12" role="alert">
          <h1 className="kicker kicker-accent m-0">{tx('slow')}</h1>
          <p className="mt-4 text-body text-[var(--ink-soft)]">{tx('slowP')}</p>
        </div>
      </div>
    );
  }

  const invite = await cohortInvite(await getDb(), raw);
  if (!invite) {
    if (normalizeCode(raw)) throttle.fail(ip, 'join');
    notFound();
  }
  // One spelling of the link, so the code on a printed card and the address bar always match.
  const here = joinPath(invite.code);
  const study = isStudyCourse(invite.course);
  const kind = kindOf(invite.course);
  const first = groupUnits(invite.course, lang)[0]?.href ?? GROUP_COURSES[invite.course].path;
  const member = user ? await isCohortMember(await getDb(), user.id, invite.id) : false;

  return (
    <div className="shell max-w-3xl pt-10 sm:pt-16">
      <article className="paper rise relative overflow-hidden rounded-surface" aria-labelledby="join-title">
        <div className="join-glow" aria-hidden="true" />
        <div className="relative p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <Mark size={36} />
            <p className="kicker kicker-accent flex items-center gap-2"><Users size={13} aria-hidden="true" /> {tx('kicker')}</p>
          </div>
          <h1 id="join-title" className="page-title mt-6 break-words">{invite.name}</h1>
          <ul className="sans mt-5 flex list-none flex-wrap gap-2 p-0 text-small">
            {invite.leader && (
              <li className="join-chip"><UserRound size={14} aria-hidden="true" /> {tx('ledBy')} <b className="font-semibold">{invite.leader}</b></li>
            )}
            {invite.starts_on && (
              <li className="join-chip"><CalendarDays size={14} aria-hidden="true" /> {tx('starts')} <b className="font-semibold">{longDate(invite.starts_on, lang)}</b></li>
            )}
            <li className="join-chip mono tracking-[.2em]">{invite.code}</li>
          </ul>
          <p className="dek mt-6">{kind ? tx('whatKind').replace('{name}', pick(TRACK_META[kind].name, lang)).replace('{reading}', pick(TRACK_META[kind].kicker, lang).toLowerCase()) : study ? tx('whatStudy') : withCounts(tx('what'), lang)}</p>

          <section className="well mt-7 flex gap-4 p-5" aria-labelledby="join-privacy">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--ok-soft)] text-[var(--ok)]"><ShieldCheck size={19} aria-hidden="true" /></span>
            <div>
              <h2 id="join-privacy" className="text-ui font-semibold leading-snug sans">{tx('privacyTitle')}</h2>
              <p className="mt-1.5 text-ui leading-relaxed text-[var(--ink-soft)]">{groupPrivacy(invite.course, lang)}</p>
              <p className="sans mt-2 flex flex-wrap gap-x-5 gap-y-1 text-small">
                <Link href={lhref(lang, '/privacy')}>{tx('privacyLink')}</Link>
                <Link href={lhref(lang, SAFEGUARDING_PATH)}>{pick(SAFE_LINK, lang)}</Link>
              </p>
            </div>
          </section>

          <div className="mt-8 border-t border-[var(--rule)] pt-7">
            {member ? (
              <div role="status">
                <p className="flex items-center gap-2.5 text-title font-medium leading-tight">
                  <CheckCircle2 size={24} className="text-[var(--ok)]" aria-hidden="true" /> {joined ? tx('joined') : tx('already')}
                </p>
                <p className="mt-2 max-w-[56ch] text-ui text-[var(--ink-soft)]">{tx(study ? 'joinedPStudy' : 'joinedP')}</p>
                <p className="mt-5 flex flex-wrap gap-3">
                  <Link href={lhref(lang, first)} className="btn">{tx(study ? 'startStudy' : 'start')} <ArrowRight size={15} aria-hidden="true" /></Link>
                  <Link href={lhref(lang, '/')} className="btn btn-ghost">{tx('home')}</Link>
                </p>
              </div>
            ) : user ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
                <JoinLinkForm code={invite.code} label={tx('join')} lang={lang} />
                <p className="sans text-small text-[var(--ink-soft)]">{tx('signedInAs')} <b className="font-medium text-[var(--ink)]">{user.name}</b></p>
              </div>
            ) : (
              <div>
                <p className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
                  <Link href={lhref(lang, signupHref(here))} className="btn">{tx('create')} <ArrowRight size={15} aria-hidden="true" /></Link>
                  <Link href={lhref(lang, `/signin?next=${encodeURIComponent(here)}`)} className="btn btn-ghost">{tx('signIn')}</Link>
                </p>
                <p className="sans mt-3 text-small text-[var(--ink-soft)]">{tx('afterSignUp')}</p>
              </div>
            )}
          </div>
        </div>
      </article>
    </div>
  );
}
