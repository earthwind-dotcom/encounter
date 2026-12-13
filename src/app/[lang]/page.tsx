import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpenText, Compass, Eye, HeartHandshake, HelpCircle, Library, MessageCircle, Search, Sparkles } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { getLibrary, getQuestions, getSessions, LIBRARY_SECTIONS, withBadges, type LibraryKey } from '@/lib/content';
import { OFFER_HREF } from '@/lib/routes';
import { pick, t, type Lang } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { ConfidenceLegend, IconTile, SectionHead } from '@/components/ui';
import { JourneyTrack } from '@/components/lms/journey-track';
import { PhotoFrame, Plate } from '@/components/photo';
import { AuthorStrip } from '@/components/author-note';
import { PHOTOS } from '@/lib/photos';
import { courseModules, sessionKey } from '@/lib/course-outline';
import { canOpen, withLocks } from '@/lib/access';
import { FreeAccountTag } from '@/components/member-gate';
import { getCurrentUser } from '@/lib/session';
import { completedKeys } from '@/lib/learner';
import { MemberHome } from '@/components/home/member-home';
import { authorLd, HOME_TITLE, ldGraph, organizationLd, SITE_DESCRIPTION, seo, websiteLd } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref, localizeLinks } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = HOME_TITLE[lang];
  const description = SITE_DESCRIPTION[lang];
  return { title: { absolute: title }, description, ...seo('/', lang, { title, description }) };
}

const copy = {
  heroTitle: {
    en: 'You probably think you know who Jesus is.',
    es: 'Probablemente crees que ya sabes quién es Jesús.',
    pt: 'Você provavelmente acha que já sabe quem é Jesus.',
  },
  heroBody: {
    en: 'Most of us met a version of him secondhand: from a church, a culture war, a movie, a meme. Encounter is an honest look at the real person and the documents that tell us about him. Real scholarship, in plain words. Your hardest questions welcome. And a clear invitation, with real freedom to say no.',
    es: 'Casi todos conocimos una versión de él de segunda mano: por una iglesia, una guerra cultural, una película, un meme. Encounter es una mirada honesta a la persona real y a los documentos que nos hablan de él. Investigación seria, en palabras sencillas. Tus preguntas más difíciles son bienvenidas. Y una invitación clara, con libertad real para decir que no.',
    pt: 'A maioria de nós conheceu uma versão dele de segunda mão: por uma igreja, uma guerra cultural, um filme, um meme. Encounter é um olhar honesto para a pessoa real e para os documentos que falam dele. Pesquisa séria, em palavras simples. Suas perguntas mais difíceis são bem-vindas. E um convite claro, com liberdade real para dizer não.',
  },
  doorQ: { en: 'I have hard questions', es: 'Tengo preguntas difíciles', pt: 'Tenho perguntas difíceis' },
  doorQ2: { en: 'Straight answers on the things that stop people: suffering, hell, science, the Bible’s contradictions, the church.', es: 'Respuestas directas sobre lo que frena a la gente: el sufrimiento, el infierno, la ciencia, las contradicciones de la Biblia, la iglesia.', pt: 'Respostas diretas sobre o que trava as pessoas: sofrimento, inferno, ciência, contradições da Bíblia, a igreja.' },
  doorC: { en: 'I want to meet Jesus properly', es: 'Quiero conocer a Jesús de verdad', pt: 'Quero conhecer Jesus de verdade' },
  doorC2: { en: '{Sessions} sessions, from where the documents came from to what a life following him looks like. Alone, with a friend, or at a table.', es: '{Sessions} sesiones, desde de dónde vienen los documentos hasta cómo es una vida siguiéndolo. Solo, con un amigo o en una mesa.', pt: '{Sessions} sessões, de onde vieram os documentos até como é uma vida seguindo-o. Sozinho, com um amigo ou em grupo.' },
  doorR: { en: 'I want to read it for myself', es: 'Quiero leerla por mi cuenta', pt: 'Quero ler por conta própria' },
  doorR2: { en: 'On Its Own Terms: the four steps careful readers use on any passage, then six courses for each kind of writing.', es: 'En sus propios términos: los cuatro pasos que usan los lectores cuidadosos con cualquier pasaje, y luego seis cursos, uno por tipo de escrito.', pt: 'Nos termos dela: os quatro passos que leitores cuidadosos usam em qualquer passagem, e depois seis cursos, um para cada tipo de texto.' },
  ctaR: { en: 'Start lesson 1', es: 'Empieza la lección 1', pt: 'Comece a lição 1' },
  doorL: { en: 'I want to go deeper', es: 'Quiero profundizar', pt: 'Quero ir mais fundo' },
  doorL2: { en: 'Where the texts came from, what the original words carried, and sermons with their working shown.', es: 'De dónde vienen los textos, lo que cargaban las palabras originales y sermones con su trabajo a la vista.', pt: 'De onde vieram os textos, o que as palavras originais carregavam e sermões com o trabalho à mostra.' },
  startHere: { en: 'Start the course', es: 'Empieza el curso', pt: 'Comece o curso' },
  honestTitle: { en: 'How we tell you what we know', es: 'Cómo te decimos lo que sabemos', pt: 'Como dizemos o que sabemos' },
  honestBody: {
    en: 'Every claim carries one of five labels, so you always know whether you are reading what nearly every scholar agrees on, or our own read. We never invent a source. Where something is widely repeated but unchecked, we say so.',
    es: 'Cada afirmación lleva una de cinco etiquetas, para que siempre sepas si estás leyendo algo en lo que casi todos los especialistas coinciden, o nuestra propia lectura. Nunca inventamos una fuente. Si algo se repite mucho pero no está verificado, lo decimos.',
    pt: 'Cada afirmação leva um de cinco rótulos, para que você sempre saiba se está lendo algo em que quase todos os estudiosos concordam, ou a nossa leitura. Nunca inventamos uma fonte. Se algo é muito repetido mas não verificado, dizemos.',
  },
  courseTitle: { en: 'Come and See', es: 'Ven y ve', pt: 'Vem e vê' },
  courseBody: {
    en: 'Trust the sources, meet the person, weigh the claim, start the life.',
    es: 'Confiar en las fuentes, conocer a la persona, sopesar la afirmación, empezar la vida.',
    pt: 'Confiar nas fontes, conhecer a pessoa, pesar a afirmação, começar a vida.',
  },
  inviteTitle: { en: 'What this is heading toward', es: 'Hacia dónde va todo esto', pt: 'Para onde tudo isso vai' },
  inviteBody: {
    en: 'We won’t hide it: we hope you’ll come to trust Jesus and follow him. That’s the point. But we want you to get there honestly or not at all. No pressure, no fear tactics, no bait-and-switch. You can say no and keep coming.',
    es: 'No lo vamos a esconder: esperamos que llegues a confiar en Jesús y a seguirlo. De eso se trata. Pero queremos que llegues ahí con honestidad, o no llegues. Sin presión, sin miedo, sin trampas. Puedes decir que no y seguir viniendo.',
    pt: 'Não vamos esconder: esperamos que você passe a confiar em Jesus e a segui-lo. Esse é o ponto. Mas queremos que você chegue lá com honestidade, ou não chegue. Sem pressão, sem medo, sem truques. Você pode dizer não e continuar vindo.',
  },
  inviteCta: { en: 'Read it in plain words', es: 'Léelo en palabras sencillas', pt: 'Leia em palavras simples' },
  talkCta: { en: 'Talk to a real person', es: 'Habla con una persona real', pt: 'Fale com uma pessoa real' },
  allQuestions: { en: 'All hard questions', es: 'Todas las preguntas', pt: 'Todas as perguntas' },
  badge: { en: 'An honest path to meeting Jesus', es: 'Un camino honesto para conocer a Jesús', pt: 'Um caminho honesto para conhecer Jesus' },
  statQ: { en: 'hard questions', es: 'preguntas difíciles', pt: 'perguntas difíceis' },
  statS: { en: 'sessions', es: 'sesiones', pt: 'sessões' },
  statL: { en: 'research articles', es: 'artículos de investigación', pt: 'artigos de pesquisa' },
  preview: { en: 'A hard question, answered', es: 'Una pregunta difícil, respondida', pt: 'Uma pergunta difícil, respondida' },
  readFull: { en: 'Read the full answer', es: 'Lee la respuesta completa', pt: 'Leia a resposta completa' },
  evidence: { en: 'Where the evidence stands', es: 'Qué tan sólida es la evidencia', pt: 'O que as evidências mostram' },
  ctaQ: { en: 'Read the answers', es: 'Lee las respuestas', pt: 'Leia as respostas' },
  ctaC: { en: 'Start session 1', es: 'Empieza la sesión 1', pt: 'Comece a sessão 1' },
  ctaL: { en: 'Open the Library', es: 'Abre la biblioteca', pt: 'Abra a biblioteca' },
  unit: { en: 'Part', es: 'Parte', pt: 'Parte' },
  ways: { en: 'Four ways in', es: 'Cuatro maneras de entrar', pt: 'Quatro maneiras de entrar' },
  qTitle: { en: 'The questions people actually ask', es: 'Las preguntas que la gente de verdad hace', pt: 'As perguntas que as pessoas realmente fazem' },
} satisfies Record<string, Record<Lang, string>>;

export default async function Home() {
  const lang = await getLang();
  // Members get their own home: where they left off, their notebook, their tools.
  const member = await getCurrentUser();
  if (member) return <MemberHome user={member} lang={lang} />;
  const c = (k: keyof typeof copy) => pick(copy[k], lang);
  const all = getQuestions(lang);
  const questions = all.slice(0, 6);
  const sessions = getSessions(lang);
  const lib = getLibrary();
  const articles = (Object.keys(LIBRARY_SECTIONS) as LibraryKey[]).reduce((n, k) => n + lib[k].articles.length, 0);
  // The hero shows a real Hard Question with its labelled claims: the method, not a promise of it.
  const featured = all.find((q) => q.standing.length >= 2) ?? all[0];
  const user = await getCurrentUser();
  const done = user ? await completedKeys(user.id) : new Set<string>();
  const nextSession = sessions.find((s) => !done.has(sessionKey(s.n))) ?? sessions[0];
  const [lead, ...rest] = questions.filter((q) => q.slug !== featured?.slug).slice(0, 6);

  return (
    <>
      <JsonLd data={ldGraph(organizationLd(), websiteLd(lang), authorLd())} />
      <section className="shell grid items-center gap-12 pb-16 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_.95fr] lg:gap-14">
        <div className="rise">
          <span className="pill pill-accent"><Sparkles size={13} aria-hidden="true" /> {c('badge')}</span>
          <h1 className="mt-6 max-w-[15ch] text-display font-medium leading-[1.02] tracking-[-.028em] text-balance">
            {c('heroTitle')}
          </h1>
          <p className="dek mt-6 !text-body">{c('heroBody')}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={lhref(lang, '/questions')} className="btn">{c('doorQ')} <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link href={lhref(lang, '/course')} className="btn btn-ghost">{c('startHere')}</Link>
          </div>
          <ul className="sans m-0 mt-10 flex list-none flex-wrap gap-x-8 gap-y-3 border-t border-[var(--rule)] p-0 pt-5">
            {(
              [
                [all.length, c('statQ')],
                [sessions.length, c('statS')],
                [articles, c('statL')],
              ] as const
            ).map(([n, l]) => (
              <li key={l} className="flex items-baseline gap-2">
                <span className="text-title font-semibold tracking-[-.02em] text-[var(--ink)]">{n}</span>
                <span className="text-small text-[var(--ink-soft)]">{l}</span>
              </li>
            ))}
          </ul>
        </div>

        {featured && (
          <div className="rise rise-2 relative pt-[16rem] sm:pt-72 lg:pt-[19rem]">
            {/* The documents, not a sunset: the oldest complete New Testament, with its museum plate on the case. */}
            <PhotoFrame photo={PHOTOS.hero} lang={lang} priority position="50% 46%" className="hero-photo !absolute inset-x-0 top-0 h-[300px] sm:h-[400px] lg:-right-6 lg:left-8 lg:h-[440px]" sizes="(min-width: 1024px) 640px, 100vw" />
            <Link href={lhref(lang, `/questions/${featured.slug}`)} className="glass-strong lift group relative z-[3] block rounded-surface p-6 text-[var(--ink)] sm:p-7 lg:mr-16">
              <span className="kicker kicker-accent block">{c('preview')}</span>
              <p className="mt-4 text-title font-medium leading-tight tracking-[-.01em]">{featured.title}</p>
              <p className="mt-3 line-clamp-3 text-ui leading-relaxed text-[var(--ink-soft)]">{featured.short}</p>
              <div className="hero-evidence mt-5 border-t border-[var(--rule-strong)] pt-4">
                <p className="kicker mb-3 !text-[var(--ink-soft)]">{c('evidence')}</p>
                <ul className="m-0 list-none space-y-3 p-0">
                  {featured.standing.slice(0, 2).map((s, i) => (
                    <li key={i} className="text-small leading-snug text-[var(--ink)]">
                      <span dangerouslySetInnerHTML={{ __html: localizeLinks(lang, withBadges(`[${s.label}]`, lang)) }} /> {s.claim}
                    </li>
                  ))}
                </ul>
              </div>
              <span className="sans mt-6 inline-flex items-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">
                {c('readFull')} <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        )}
      </section>

      <section className="shell" aria-label={c('ways')}>
        <div className="grid border-y border-[var(--rule-strong)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-[var(--rule)] max-sm:divide-y max-sm:divide-[var(--rule)]">
          {(
            [
              ['/questions', 'doorQ', 'doorQ2', 'ctaQ', <HelpCircle key="q" size={20} />],
              ['/course/1', 'doorC', 'doorC2', 'ctaC', <Compass key="c" size={20} />],
              ['/study/1', 'doorR', 'doorR2', 'ctaR', <BookOpenText key="r" size={20} />],
              ['/library', 'doorL', 'doorL2', 'ctaL', <Library key="l" size={20} />],
            ] as const
          ).map(([href, h, b, cta, icon], i) => (
            <Link key={href} href={lhref(lang, href)} className={`ruled-row rise rise-${i + 1} group relative flex flex-col px-1 py-7 text-[var(--ink)] sm:px-5 sm:py-8 lg:px-6 lg:first:pl-1 sm:[&:nth-child(-n+2)]:max-lg:border-b sm:[&:nth-child(-n+2)]:max-lg:border-[var(--rule)] sm:[&:nth-child(odd)]:max-lg:pl-1`}>
              <span className="flex items-center justify-between">
                <IconTile>{icon}</IconTile>
                <span className="mono text-micro text-[var(--ink-soft)]">0{i + 1}</span>
              </span>
              <span className="mt-5 block text-title font-medium leading-tight group-hover:text-[var(--accent-ink)]">{c(h)}</span>
              <span className="mt-2 block flex-1 text-ui leading-normal text-[var(--ink-soft)]">{withCounts(c(b), lang)}</span>
              <span className="sans mt-5 inline-flex items-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">
                {c(cta)} <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="shell mt-24" aria-labelledby="home-q">
        <SectionHead id="home-q" kicker={t('navQuestions', lang)} title={c('qTitle')} href={lhref(lang, '/questions')} linkLabel={c('allQuestions')} />
        <div className="grid gap-10 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] lg:gap-14">
          {/* A museum plate, not a mood photo: the stone that names Pilate. */}
          {PHOTOS.questions && (
            <Plate photo={PHOTOS.questions} lang={lang} no={pick({ en: 'Object 02', es: 'Objeto 02', pt: 'Objeto 02' }, lang)} ratio="4 / 5" position="50% 40%" sizes="(min-width: 1024px) 440px, 100vw" className="max-lg:max-w-[460px]" />
          )}
          <div className="min-w-0">
            {lead && (
              <Link href={lhref(lang, `/questions/${lead.slug}`)} className="group block border-t border-[var(--rule-strong)] pb-7 pt-6 text-[var(--ink)]">
                <span className="mono text-micro text-[var(--accent-ink)]">{String(lead.order).padStart(2, '0')}</span>
                <span className="mt-2 block max-w-[24ch] text-heading font-medium leading-[1.12] tracking-[-.012em] group-hover:text-[var(--accent-ink)]">{lead.title}</span>
                <span className="mt-3 block max-w-[56ch] text-body leading-relaxed text-[var(--ink-soft)]"><span className="line-clamp-3">{lead.short}</span></span>
                <span className="sans mt-4 inline-flex items-center gap-1.5 text-small font-medium text-[var(--accent-ink)]">{c('readFull')} <ArrowRight size={14} aria-hidden="true" className="transition-transform group-hover:translate-x-1" /></span>
              </Link>
            )}
            <ul className="ruled m-0 list-none p-0">
              {rest.map((q) => (
                <li key={q.slug}>
                  <Link href={lhref(lang, `/questions/${q.slug}`)} className="ruled-row group grid grid-cols-[2.2rem_minmax(0,1fr)_auto] items-start gap-3 py-4 text-[var(--ink)]">
                    <span className="mono pt-1 text-micro text-[var(--accent-ink)]">{String(q.order).padStart(2, '0')}</span>
                    <span className="min-w-0">
                      <span className="block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{q.title}</span>
                      <span className="mt-1 line-clamp-1 text-small text-[var(--ink-soft)]">{q.short}</span>
                    </span>
                    <ArrowRight size={16} aria-hidden="true" className="mt-1 text-[var(--faint)] transition-all group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="shell mt-24" aria-labelledby="home-course">
        <div className="grid gap-10 border-t border-[var(--rule-strong)] pt-10 lg:grid-cols-[.75fr_1.25fr]">
          <div>
            <p className="kicker kicker-accent">{c('courseTitle')}</p>
            <h2 id="home-course" className="mt-3 text-heading font-medium leading-tight tracking-[-.012em]">{c('courseBody')}</h2>
            <p className="mt-4 text-ui text-[var(--ink-soft)]">{withCounts(c('doorC2'), lang)}</p>
            <Link href={lhref(lang, '/course')} className="btn mt-7">{c('startHere')} <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="min-w-0 self-center">
            <JourneyTrack modules={withLocks(courseModules(lang, done, sessions), !!user)} nextId={user ? sessionKey(nextSession.n) : undefined} label={c('courseTitle')} lockedLabel={t('freeAccount', lang)} status={{ done: t('statusDone', lang), next: t('statusNext', lang) }} lang={lang} />
            <Link href={lhref(lang, `/course/${nextSession.n}`)} className="ruled-row group mt-7 flex items-center gap-4 border-y border-[var(--rule-strong)] px-1 py-4 text-[var(--ink)]">
              <span className="lesson-numeral !text-heading">{String(nextSession.n).padStart(2, '0')}</span>
              <span className="min-w-0 flex-1">
                <span className="kicker">{user && done.size ? pick({ en: 'Up next for you', es: 'Lo que sigue para ti', pt: 'O próximo para você' }, lang) : pick({ en: 'Session one', es: 'Sesión uno', pt: 'Sessão um' }, lang)}</span>
                <span className="mt-1 block text-body font-medium leading-snug group-hover:text-[var(--accent-ink)]">{nextSession.title}</span>
                {!canOpen(`/course/${nextSession.n}`, !!user) && <FreeAccountTag lang={lang} className="mt-1" />}
              </span>
              <ArrowRight size={18} aria-hidden="true" className="text-[var(--accent)] transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </section>

      <section className="shell mt-24" aria-labelledby="home-read">
        <div className="border-t border-[var(--rule-strong)] pt-10">
          <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-14">
            <div>
              <p className="kicker kicker-accent">{pick({ en: 'How we read', es: 'Cómo leemos', pt: 'Como lemos' }, lang)}</p>
              <h2 id="home-read" className="mt-3 text-heading font-medium leading-tight tracking-[-.012em]">
                {pick({ en: 'Evidence first. Conclusions last.', es: 'Primero la evidencia. Las conclusiones al final.', pt: 'Primeiro a evidência. As conclusões por último.' }, lang)}
              </h2>
              <p className="mt-4 text-body leading-relaxed text-[var(--ink-soft)]">
                {pick(
                  {
                    en: 'A passage means what its writer meant to its first hearers before it means anything to us. Every answer, session and study here is built the same way, in four steps, and you can learn to do it yourself.',
                    es: 'Un pasaje significa lo que su autor quiso decir a sus primeros oyentes antes de significar algo para nosotros. Cada respuesta, sesión y estudio aquí se construye igual, en cuatro pasos, y tú puedes aprender a hacerlo.',
                    pt: 'Uma passagem significa o que o autor quis dizer aos primeiros ouvintes antes de significar algo para nós. Cada resposta, sessão e estudo aqui é feito do mesmo jeito, em quatro passos, e você pode aprender a fazer isso.',
                  },
                  lang,
                )}
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                <Link href={lhref(lang, '/study')} className="btn">{pick({ en: 'Learn the four steps', es: 'Aprende los cuatro pasos', pt: 'Aprenda os quatro passos' }, lang)} <ArrowRight size={16} aria-hidden="true" /></Link>
                <Link href={lhref(lang, '/about/method')} className="hit sans inline-flex items-center gap-1.5 text-small font-medium">
                  {pick({ en: 'The method behind it', es: 'El método detrás', pt: 'O método por trás' }, lang)} <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>
            </div>
            <ol className="read-steps m-0 grid list-none grid-cols-2 gap-3 self-center p-0 xl:grid-cols-4">
              {(
                [
                  ['observe', <Eye key="o" size={18} />, { en: 'Observe', es: 'Observar', pt: 'Observar' }, { en: 'What is actually on the page?', es: '¿Qué hay de verdad en la página?', pt: 'O que está de fato na página?' }],
                  ['investigate', <Search key="i" size={18} />, { en: 'Investigate', es: 'Investigar', pt: 'Investigar' }, { en: 'What would the first hearers have known?', es: '¿Qué sabían los primeros oyentes?', pt: 'O que os primeiros ouvintes sabiam?' }],
                  ['interpret', <Compass key="n" size={18} />, { en: 'Interpret', es: 'Interpretar', pt: 'Interpretar' }, { en: 'What is it saying, and how do we know?', es: '¿Qué está diciendo, y cómo lo sabemos?', pt: 'O que ela diz, e como sabemos?' }],
                  ['reflect', <HeartHandshake key="r" size={18} />, { en: 'Reflect', es: 'Reflexionar', pt: 'Refletir' }, { en: 'What does it ask of us?', es: '¿Qué nos pide?', pt: 'O que ela pede de nós?' }],
                ] as const
              ).map(([id, icon, name, q], i) => (
                <li key={id} className="read-step relative rounded-surface border border-[var(--rule)] bg-[var(--glass-inner)] p-4 sm:p-5">
                  <span className="flex items-center justify-between">
                    <span className="grid h-10 w-10 place-items-center rounded-control bg-[var(--accent-soft)] text-[var(--accent)]">{icon}</span>
                    <span className="mono text-micro text-[var(--faint)]">0{i + 1}</span>
                  </span>
                  <span className="mt-4 block text-body font-medium">{pick(name, lang)}</span>
                  <span className="mt-1 block text-ui leading-snug text-[var(--ink-soft)]">{pick(q, lang)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="shell mt-24" aria-labelledby="home-honest">
        <div className="grid gap-10 border-t border-[var(--rule-strong)] pt-10 md:grid-cols-[1fr_1.1fr] md:gap-14">
          <div>
            <p className="kicker kicker-accent">{c('honestTitle')}</p>
            <h2 id="home-honest" className="mt-3 text-heading font-medium leading-tight tracking-[-.012em]">
              {pick({ en: 'Five labels. Every claim.', es: 'Cinco etiquetas. Cada afirmación.', pt: 'Cinco rótulos. Cada afirmação.' }, lang)}
            </h2>
            <p className="mt-4 text-body leading-relaxed text-[var(--ink-soft)]">{c('honestBody')}</p>
            <Link href={lhref(lang, '/about/method')} className="hit sans mt-6 inline-flex items-center gap-1.5 text-small font-medium">
              {pick({ en: 'How the work is done', es: 'Cómo se hace el trabajo', pt: 'Como o trabalho é feito' }, lang)} <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <ConfidenceLegend lang={lang} />
        </div>
      </section>

      <AuthorStrip lang={lang} />

      <section className="shell mt-16" aria-labelledby="home-invite">
        <PhotoFrame photo={PHOTOS.invite} className="!rounded-surface px-4 py-16 sm:px-10 sm:py-24" sizes="(min-width: 1280px) 1200px, 100vw">
          <div className="glass-strong relative z-[2] mx-auto max-w-[760px] !rounded-surface px-7 py-12 text-center sm:px-12 sm:py-14">
            <p className="kicker kicker-accent relative">{c('inviteTitle')}</p>
            <p id="home-invite" className="relative mx-auto mt-5 max-w-[46ch] text-title leading-relaxed text-balance">{c('inviteBody')}</p>
            <div className="relative mt-9 flex flex-wrap justify-center gap-3">
              <Link href={lhref(lang, OFFER_HREF)} className="btn">{c('inviteCta')}</Link>
              <Link href={lhref(lang, '/talk')} className="btn btn-ghost"><MessageCircle size={16} aria-hidden="true" /> {c('talkCta')}</Link>
            </div>
          </div>
        </PhotoFrame>
      </section>
    </>
  );
}
