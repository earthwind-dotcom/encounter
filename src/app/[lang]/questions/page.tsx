import type { Metadata } from 'next';
import Link from 'next/link';
import { getLang } from '@/lib/lang';
import { getQuestions, readingMinutes } from '@/lib/content';
import { getCurrentUser } from '@/lib/session';
import { indexMember } from '@/lib/indexes';
import { fill } from '@/lib/index-filter';
import { countLabel, pick, QUESTION_WORD, t, type Lang } from '@/lib/i18n';
import { ArrowRight, MessageCircle } from 'lucide-react';
import { EvidenceBar, EvidenceKey, IconTile, PageHeader } from '@/components/ui';
import { CatalogFilter } from '@/components/indexes/catalog-filter';
import { catalogLabels, IX } from '@/components/indexes/copy';
import { FeatureQuestion, FeatureSmall, QuestionRow, type QuestionEntry } from '@/components/indexes/entries';
import { PhotoFrame } from '@/components/photo';
import { PHOTOS } from '@/lib/photos';
import { breadcrumbLd, collectionLd, ldGraph, seo } from '@/lib/seo';
import { JsonLd } from '@/components/json-ld';
import { lhref } from '@/lib/lang-url';

/** Cached for visitors (F205, src/lib/public-cache.ts); signed-in readers get signed-in/ twin. */
export const dynamic = 'force-static';
export const revalidate = 3600;

const DESCRIPTION: Record<Lang, string> = { en: 'Honest, research-grounded answers to the questions that stop people from taking Jesus seriously.', es: 'Respuestas honestas y basadas en investigación a las preguntas que impiden tomar en serio a Jesús.', pt: 'Respostas honestas e baseadas em pesquisa às perguntas que impedem as pessoas de levar Jesus a sério.' };

export async function generateMetadata(): Promise<Metadata> {
  const lang = await getLang();
  const title = pick({ en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' }, lang);
  const description = pick(DESCRIPTION, lang);
  return { title, description, ...seo('/questions', lang, { title, description }) };
}

/** The themes, in the order the map shows them, each with the one line that says what lives there. */
const THEMES: Record<string, { name: Record<Lang, string>; lead: Record<Lang, string> }> = {
  history: {
    name: { en: 'History', es: 'Historia', pt: 'História' },
    lead: {
      en: 'Did it happen, and what did the first witnesses actually claim? Start with the sources.',
      es: '¿Pasó de verdad, y qué afirmaron realmente los primeros testigos? Empieza por las fuentes.',
      pt: 'Aconteceu mesmo, e o que as primeiras testemunhas realmente afirmaram? Comece pelas fontes.',
    },
  },
  'the-bible': {
    name: { en: 'The Bible', es: 'La Biblia', pt: 'A Bíblia' },
    lead: {
      en: 'Where the texts came from, why they seem to disagree, and the pages that are hard to read.',
      es: 'De dónde vienen los textos, por qué parecen contradecirse y las páginas que cuesta leer.',
      pt: 'De onde vieram os textos, por que parecem discordar e as páginas difíceis de ler.',
    },
  },
  'god-and-evil': {
    name: { en: 'God and suffering', es: 'Dios y el sufrimiento', pt: 'Deus e o sofrimento' },
    lead: {
      en: 'Pain, judgment and anger at God, taken seriously and not explained away.',
      es: 'El dolor, el juicio y el enojo con Dios, tomados en serio y sin explicaciones fáciles.',
      pt: 'A dor, o juízo e a raiva de Deus, levados a sério e sem explicações fáceis.',
    },
  },
  belief: {
    name: { en: 'Believing', es: 'Creer', pt: 'Crer' },
    lead: {
      en: 'What trust, doubt and prayer look like on an ordinary Tuesday.',
      es: 'Cómo se ven la confianza, la duda y la oración en un martes cualquiera.',
      pt: 'Como a confiança, a dúvida e a oração aparecem numa terça-feira qualquer.',
    },
  },
  church: {
    name: { en: 'The church', es: 'La iglesia', pt: 'A igreja' },
    lead: {
      en: 'When the people of God have done harm, and who gets a voice.',
      es: 'Cuando el pueblo de Dios ha hecho daño, y quién tiene voz.',
      pt: 'Quando o povo de Deus causou dano, e quem tem voz.',
    },
  },
};

const intro = {
  en: 'The questions people actually ask, answered straight. We don’t defend the Bible by quoting the Bible at you. We show you the evidence, tell you how sure scholars are, name the real debates, and let you weigh it.',
  es: 'Las preguntas que la gente de verdad hace, respondidas sin rodeos. No defendemos la Biblia citándote la Biblia. Te mostramos la evidencia, te decimos qué tan seguros están los especialistas, nombramos los debates reales y te dejamos sopesarlo.',
  pt: 'As perguntas que as pessoas realmente fazem, respondidas sem rodeios. Não defendemos a Bíblia citando a Bíblia para você. Mostramos a evidência, dizemos o quão seguros os estudiosos estão, nomeamos os debates reais e deixamos você pesar.',
};

export default async function QuestionsPage() {
  const lang = await getLang();
  const questions = getQuestions(lang);
  const user = await getCurrentUser();
  const member = user ? await indexMember(user.id, lang) : null;
  const done = member?.done ?? new Set<string>();
  const session = member?.session ?? null;
  const known = Object.keys(THEMES);
  const rank = (th: string) => (known.includes(th) ? known.indexOf(th) : known.length);
  const themes = [...new Set(questions.map((q) => q.theme))].sort((a, b) => rank(a) - rank(b));
  const themeName = (th: string) => (THEMES[th] ? pick(THEMES[th].name, lang) : th);

  // Numbered in the order they appear on the page (grouped by theme), not by their file order.
  const entries: QuestionEntry[] = [];
  for (const th of themes)
    for (const q of questions.filter((x) => x.theme === th))
      entries.push({
        slug: q.slug,
        title: q.title,
        short: q.short,
        theme: q.theme,
        labels: q.standing.map((s) => s.label),
        minutes: readingMinutes(q.body),
        sessions: q.sessions,
        number: entries.length + 1,
        done: done.has(`question:${q.slug}`),
        mine: session !== null && q.sessions.includes(session),
        inEnglish: lang !== 'en' && !q.translated ? t('inEnglish', lang) : undefined,
      });
  const read = entries.filter((e) => e.done).length;
  const mineCount = entries.filter((e) => e.mine).length;
  const allLabels = entries.flatMap((e) => e.labels);

  // Featured: what the member's session raises (unread first); otherwise the first question of each of the first three themes.
  const mineFirst = entries.filter((e) => e.mine).sort((a, b) => Number(a.done) - Number(b.done));
  const featured = mineFirst.length ? mineFirst.slice(0, 3) : themes.slice(0, 3).map((th) => entries.find((e) => e.theme === th)!).filter(Boolean);
  const featureKicker = mineFirst.length
    ? fill(pick({ en: 'Session {n} raises this', es: 'La sesión {n} plantea esto', pt: 'A sessão {n} levanta isto' }, lang), { n: session ?? '' })
    : pick({ en: 'A good place to start', es: 'Un buen punto de partida', pt: 'Um bom ponto de partida' }, lang);

  const labels = catalogLabels(lang, {
    where: { en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' },
    placeholder: { en: 'Search the questions', es: 'Busca en las preguntas', pt: 'Busque nas perguntas' },
    noun: { en: 'questions', es: 'preguntas', pt: 'perguntas' },
  });

  const hub = pick({ en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' }, lang);
  const ld = ldGraph(
    collectionLd({ path: '/questions', name: hub, description: pick(DESCRIPTION, lang), lang, items: [...questions].sort((a, b) => a.order - b.order).map((q) => ({ name: q.title, path: `/questions/${q.slug}` })) }),
    breadcrumbLd([{ name: 'Encounter', path: '/' }, { name: hub, path: '/questions' }], lang),
  );

  return (
    <div className="shell pb-6">
      <JsonLd data={ld} />
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,.9fr)] lg:items-start lg:gap-12">
        <PageHeader kicker={t('navQuestions', lang)} title={pick({ en: 'Ask the hard ones.', es: 'Pregunta lo difícil.', pt: 'Pergunte o difícil.' }, lang)} dek={pick(intro, lang)} />
        <PhotoFrame photo={PHOTOS.questionsPage} priority quality={60} className="rise rise-2 h-[180px] !rounded-surface sm:h-[240px] lg:mt-16 lg:h-[300px]" sizes="(min-width: 1024px) 520px, 100vw">
          <span aria-hidden="true" className="absolute inset-0 z-[1] bg-[linear-gradient(to_top,rgb(0_0_0/.62),rgb(0_0_0/.2)_60%,transparent)]" />
          <p className="absolute bottom-5 left-6 right-6 z-[2] m-0 max-w-[30ch] text-balance text-title italic leading-snug text-white [text-shadow:0_2px_14px_rgb(0_0_0/.5)]">
            {pick({ en: 'Doubt was never a disqualifier. Bring all of it.', es: 'La duda nunca descalificó a nadie. Trae todo.', pt: 'A dúvida nunca desqualificou ninguém. Traga tudo.' }, lang)}
          </p>
        </PhotoFrame>
      </div>

      {/* The confidence summary: how sure the evidence is, across every answer. */}
      <section aria-labelledby="q-summary" className="paper rise rise-3 mt-10 grid grid-cols-2 overflow-hidden lg:grid-cols-[minmax(0,.7fr)_minmax(0,1.5fr)_minmax(0,.8fr)]">
        <h2 id="q-summary" className="sr-only">{pick({ en: 'At a glance', es: 'De un vistazo', pt: 'De relance' }, lang)}</h2>
        <div className="p-5 sm:p-6">
          <p className="kicker">{pick({ en: 'In this index', es: 'En este índice', pt: 'Neste índice' }, lang)}</p>
          <p className="finish-figure mt-2">{entries.length}</p>
          <p className="sans mt-2 text-small text-[var(--ink-soft)]">{fill(pick({ en: 'questions, in {n} themes', es: 'preguntas, en {n} temas', pt: 'perguntas, em {n} temas' }, lang), { n: themes.length })}</p>
        </div>
        <div className="order-last col-span-2 border-t border-[var(--rule)] p-5 sm:p-6 lg:order-none lg:col-span-1 lg:border-l lg:border-t-0">
          <EvidenceBar
            labels={allLabels}
            lang={lang}
            caption={fill(pick({ en: '{n} claims, each labelled for how sure the evidence is', es: '{n} afirmaciones, cada una marcada según qué tan segura es la evidencia', pt: '{n} afirmações, cada uma marcada pelo grau de certeza da evidência' }, lang), { n: allLabels.length })}
            className="[&_.evidence-bar]:!h-2.5 [&_.evidence-bar]:!w-full [&_.evidence-counts]:!mt-3"
          />
        </div>
        <div className="border-l border-[var(--rule)] p-5 sm:p-6">
          {member ? (
            <>
              <p className="kicker">{pick({ en: 'Your reading', es: 'Tu lectura', pt: 'Sua leitura' }, lang)}</p>
              <p className="sans mt-2 text-title font-semibold leading-tight text-[var(--ink)]">{fill(pick(IX.ofRead, lang), { n: read, total: entries.length })}</p>
              <span className="bar mt-3 block" aria-hidden="true"><span className="path-bar block h-full rounded-full bg-[linear-gradient(90deg,var(--accent),var(--gold))]" style={{ width: `${entries.length ? (read / entries.length) * 100 : 0}%` }} /></span>
              {session !== null && <p className="sans mt-3 text-small text-[var(--ink-soft)]">{fill(pick({ en: 'Session {n} links to {m}.', es: 'La sesión {n} enlaza a {m}.', pt: 'A sessão {n} leva a {m}.' }, lang), { n: session, m: countLabel(mineCount, QUESTION_WORD, lang) })}</p>}
            </>
          ) : (
            <>
              <p className="kicker">{pick({ en: 'Read freely', es: 'Lee con libertad', pt: 'Leia à vontade' }, lang)}</p>
              <p className="sans mt-2 text-small leading-relaxed text-[var(--ink-soft)]">
                {pick({ en: 'Every answer is open, no account needed. A free account only keeps track of what you’ve read.', es: 'Todas las respuestas están abiertas, sin cuenta. Una cuenta gratis solo lleva la cuenta de lo que has leído.', pt: 'Todas as respostas estão abertas, sem conta. Uma conta grátis só acompanha o que você já leu.' }, lang)}
              </p>
            </>
          )}
        </div>
      </section>
      <div className="mt-4">
        <EvidenceKey lang={lang} title={pick({ en: 'What the labels mean:', es: 'Qué significan las etiquetas:', pt: 'O que os rótulos significam:' }, lang)} />
      </div>

      <CatalogFilter
        scope="/questions/"
        total={entries.length}
        groups={themes.map((th) => ({ id: th, label: themeName(th), count: entries.filter((e) => e.theme === th).length }))}
        mine={member && session !== null && mineCount > 0 ? { label: fill(pick(IX.forSession, lang), { n: session }), count: mineCount } : null}
        labels={labels}
      >
        {featured.length > 0 && (
          <section data-feature="" aria-labelledby="q-featured" className="mt-10">
            <h2 id="q-featured" className="sr-only">{featureKicker}</h2>
            <div className={`grid gap-4 ${featured.length > 1 ? 'lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]' : ''}`}>
              <FeatureQuestion q={featured[0]} kicker={featureKicker} current={session} lang={lang} member={!!member} />
              {featured.length > 1 && (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                  {featured.slice(1).map((q) => <FeatureSmall key={q.slug} q={q} lang={lang} member={!!member} />)}
                </div>
              )}
            </div>
          </section>
        )}

        {themes.map((theme) => {
          const items = entries.filter((e) => e.theme === theme);
          const readHere = items.filter((e) => e.done).length;
          return (
            <section key={theme} data-section="" className="mt-12 grid gap-4 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-10" aria-labelledby={`theme-${theme}`}>
              <div className="lg:sticky lg:top-28 lg:self-start lg:pt-6">
                <h2 id={`theme-${theme}`} className="text-heading font-medium leading-tight tracking-[-.012em]">{themeName(theme)}</h2>
                {THEMES[theme] && <p className="mt-2 max-w-[44ch] text-ui italic leading-snug text-[var(--ink-soft)]">{pick(THEMES[theme].lead, lang)}</p>}
                <p className="sans mt-3 text-small text-[var(--faint)]">
                  {countLabel(items.length, QUESTION_WORD, lang)}
                  {member && <span className="meta-dot ml-2">{fill(pick(IX.ofRead, lang), { n: readHere, total: items.length })}</span>}
                </p>
              </div>
              <ul className="ruled m-0 list-none p-0">
                {items.map((q) => <QuestionRow key={q.slug} q={q} member={!!member} current={session} lang={lang} showUnread={read > 0} />)}
              </ul>
            </section>
          );
        })}
      </CatalogFilter>

      <Link href={lhref(lang, '/talk')} className="paper lift mt-14 flex flex-wrap items-center gap-4 p-6 text-[var(--ink)]">
        <IconTile><MessageCircle size={19} /></IconTile>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-medium">
            {pick({ en: 'Don’t see your question? Ask it.', es: '¿No ves tu pregunta? Hazla.', pt: 'Não vê sua pergunta? Pergunte.' }, lang)}
          </span>
          <span className="sans block text-small text-[var(--ink-soft)]">
            {pick({ en: 'A real person reads every one.', es: 'Una persona real lee cada una.', pt: 'Uma pessoa real lê cada uma.' }, lang)}
          </span>
        </span>
        <span className="btn btn-sm">{t('navTalk', lang)} <ArrowRight size={14} /></span>
      </Link>
    </div>
  );
}
