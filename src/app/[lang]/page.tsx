import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Eye, HeartHandshake, Search } from 'lucide-react';
import { getLang } from '@/lib/lang';
import { getLibrary, getQuestions, getSessions, LIBRARY_SECTIONS, type LibraryKey } from '@/lib/content';
import { pick, t, type Lang } from '@/lib/i18n';
import { withCounts } from '@/lib/counts';
import { ConfidenceLegend, SectionHead } from '@/components/ui';
import { Plate } from '@/components/photo';
import { AuthorStrip } from '@/components/author-note';
import { PHOTOS, type Photo } from '@/lib/photos';
import { courseModules } from '@/lib/course-outline';
import { getCurrentUser } from '@/lib/session';
import { MemberHome } from '@/components/home/member-home';
import { authorLd, HOME_TITLE, ldGraph, organizationLd, SITE_DESCRIPTION, seo, websiteLd } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref } from '@/lib/lang-url';
import { AnswerScene, CinemaHome, CodexScene, CourseScene, Doors, FullDay, SunriseHero, type Door } from '@/components/cinema/home-cinema';
import '../cinema-home.css';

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
  const L = (o: Record<Lang, string>) => pick(o, lang);
  const door = (href: string, h: keyof typeof copy, b: keyof typeof copy, cta: keyof typeof copy, photo: Photo, position?: string): Door => ({ href, title: c(h), body: withCounts(c(b), lang), cta: c(cta), photo, position });

  return (
    <>
      <JsonLd data={ldGraph(organizationLd(), websiteLd(lang), authorLd())} />
      <CinemaHome lang={lang}>
        <SunriseHero lang={lang} badge={c('badge')} title={c('heroTitle')} body={c('heroBody')} ctaQ={c('doorQ')} ctaC={c('startHere')} stats={`${all.length} ${c('statQ')} · ${sessions.length} ${c('statS')} · ${articles} ${c('statL')}`} />

        <Doors
          lang={lang}
          label={c('ways')}
          doors={[
            door('/questions', 'doorQ', 'doorQ2', 'ctaQ', PHOTOS.questionsPage!),
            door('/course/1', 'doorC', 'doorC2', 'ctaC', PHOTOS.study!),
            door('/study/1', 'doorR', 'doorR2', 'ctaR', PHOTOS.about!, '60% 50%'),
            door('/library', 'doorL', 'doorL2', 'ctaL', PHOTOS.course!),
          ]}
        />

        <div className="cin-paper">
        {featured && <AnswerScene lang={lang} kicker={c('preview')} title={featured.title} short={featured.short} evidence={c('evidence')} standing={featured.standing.slice(0, 2)} href={`/questions/${featured.slug}`} cta={c('readFull')} />}

        <section className="shell py-24" aria-labelledby="home-q">
          <div data-reveal=""><SectionHead id="home-q" kicker={t('navQuestions', lang)} title={c('qTitle')} href={lhref(lang, '/questions')} linkLabel={c('allQuestions')} /></div>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)] lg:gap-14">
            {PHOTOS.questions && (
              <div data-drift="" data-reveal="">
                <Plate photo={PHOTOS.questions} lang={lang} no={L({ en: 'Object 02', es: 'Objeto 02', pt: 'Objeto 02' })} ratio="4 / 5" position="50% 40%" sizes="(min-width: 1024px) 440px, 100vw" className="max-lg:max-w-[460px]" />
              </div>
            )}
            <ul className="ruled m-0 min-w-0 list-none self-center p-0">
              {questions.filter((q) => q.slug !== featured?.slug).map((q, i) => (
                <li key={q.slug} data-reveal="" style={{ ['--i' as string]: i }}>
                  <Link href={lhref(lang, `/questions/${q.slug}`)} className="ruled-row group grid grid-cols-[2.4rem_minmax(0,1fr)_auto] items-start gap-3 py-6 text-[var(--ink)]">
                    <span className="mono pt-2 text-micro text-[var(--accent-ink)]">{String(q.order).padStart(2, '0')}</span>
                    <span className="min-w-0">
                      <span className="block text-heading font-medium leading-[1.12] tracking-[-.015em] transition-transform duration-500 group-hover:translate-x-1.5 group-hover:text-[var(--accent-ink)]">{q.title}</span>
                      <span className="mt-2 line-clamp-2 text-ui leading-normal text-[var(--ink-soft)]">{q.short}</span>
                    </span>
                    <ArrowRight size={18} aria-hidden="true" className="mt-2 text-[var(--faint)] transition-all group-hover:translate-x-1 group-hover:text-[var(--accent)]" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        </div>

        <CourseScene lang={lang} kicker={c('courseTitle')} title={c('courseBody')} body={withCounts(c('doorC2'), lang)} cta={c('startHere')} modules={courseModules(lang, new Set(), sessions)} part={c('unit')} />

        <CodexScene
          lang={lang}
          kicker={L({ en: 'How we read', es: 'Cómo leemos', pt: 'Como lemos' })}
          title={L({ en: 'Evidence first. Conclusions last.', es: 'Primero la evidencia. Las conclusiones al final.', pt: 'Primeiro a evidência. As conclusões por último.' })}
          body={L({
            en: 'A passage means what its writer meant to its first hearers before it means anything to us. Every answer, session and study here is built the same way, in four steps, and you can learn to do it yourself.',
            es: 'Un pasaje significa lo que su autor quiso decir a sus primeros oyentes antes de significar algo para nosotros. Cada respuesta, sesión y estudio aquí se construye igual, en cuatro pasos, y tú puedes aprender a hacerlo.',
            pt: 'Uma passagem significa o que o autor quis dizer aos primeiros ouvintes antes de significar algo para nós. Cada resposta, sessão e estudo aqui é feito do mesmo jeito, em quatro passos, e você pode aprender a fazer isso.',
          })}
          cta={L({ en: 'Learn the four steps', es: 'Aprende los cuatro pasos', pt: 'Aprenda os quatro passos' })}
          cta2={L({ en: 'The method behind it', es: 'El método detrás', pt: 'O método por trás' })}
          steps={[
            { id: 'observe', icon: <Eye size={18} />, name: L({ en: 'Observe', es: 'Observar', pt: 'Observar' }), q: L({ en: 'What is actually on the page?', es: '¿Qué hay de verdad en la página?', pt: 'O que está de fato na página?' }) },
            { id: 'investigate', icon: <Search size={18} />, name: L({ en: 'Investigate', es: 'Investigar', pt: 'Investigar' }), q: L({ en: 'What would the first hearers have known?', es: '¿Qué sabían los primeros oyentes?', pt: 'O que os primeiros ouvintes sabiam?' }) },
            { id: 'interpret', icon: <Compass size={18} />, name: L({ en: 'Interpret', es: 'Interpretar', pt: 'Interpretar' }), q: L({ en: 'What is it saying, and how do we know?', es: '¿Qué está diciendo, y cómo lo sabemos?', pt: 'O que ela diz, e como sabemos?' }) },
            { id: 'reflect', icon: <HeartHandshake size={18} />, name: L({ en: 'Reflect', es: 'Reflexionar', pt: 'Refletir' }), q: L({ en: 'What does it ask of us?', es: '¿Qué nos pide?', pt: 'O que ela pede de nós?' }) },
          ]}
        />

        <div className="cin-paper cin-paper-2">
        <section className="shell pt-28" aria-labelledby="home-honest">
          <div className="grid gap-10 md:grid-cols-[1fr_1.1fr] md:items-center md:gap-14">
            <div data-reveal="">
              <p className="kicker kicker-accent">{c('honestTitle')}</p>
              <h2 id="home-honest" className="mt-3 text-display font-normal leading-none text-balance tracking-[-.034em]">
                {L({ en: 'Five labels. Every claim.', es: 'Cinco etiquetas. Cada afirmación.', pt: 'Cinco rótulos. Cada afirmação.' })}
              </h2>
              <p className="mt-5 text-body leading-relaxed text-[var(--ink-soft)]">{c('honestBody')}</p>
              <Link href={lhref(lang, '/about/method')} className="hit sans mt-6 inline-flex items-center gap-1.5 text-small font-medium">
                {L({ en: 'How the work is done', es: 'Cómo se hace el trabajo', pt: 'Como o trabalho é feito' })} <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            <div data-reveal="" style={{ ['--i' as string]: 2 }}><ConfidenceLegend lang={lang} /></div>
          </div>
        </section>

        <div data-reveal=""><AuthorStrip lang={lang} /></div>
        </div>

        <FullDay lang={lang} kicker={c('inviteTitle')} body={c('inviteBody')} cta={c('inviteCta')} talk={c('talkCta')} />
      </CinemaHome>
    </>
  );
}
