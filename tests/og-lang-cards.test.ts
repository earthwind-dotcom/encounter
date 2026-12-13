import { afterEach, describe, expect, it, vi } from 'vitest';
import { seo, shareCardPath } from '@/lib/seo';
import { cardParams, cardText } from '@/lib/og-cards';
import { getLesson, getLessons } from '@/lib/study';
import { getPractices } from '@/lib/practices';
import { getQuestion, getQuestions, getSession, getSessions } from '@/lib/content';
import { LANGS, type Lang } from '@/lib/i18n';

/**
 * Share cards in the reader's language (F229): /es and /pt pages point og:image and twitter:image
 * at a card rendered in that language; a missing translation falls back to the English title.
 */

const lang = vi.hoisted(() => ({ current: 'en' as 'en' | 'es' | 'pt' }));
vi.mock('@/lib/lang', () => ({ getLang: async () => lang.current, restoreSavedLang: async () => {} }));

// What the card route hands the renderer: the render test checks the text it draws.
const drawn = vi.hoisted(() => [] as { title: string; kicker: string; lang?: string }[]);
vi.mock('@/lib/og', async (orig) => {
  const real = await orig<typeof import('@/lib/og')>();
  return {
    ...real,
    shareCard: async (t: Parameters<typeof real.shareCard>[0]) => {
      drawn.push(t);
      return real.shareCard(t);
    },
  };
});

type Img = { url: string; width?: number; height?: number; type?: string; alt?: string };
const ogImages = (m: { openGraph?: unknown }) => ((m.openGraph as { images?: Img[] })?.images ?? []).map((i) => i.url);
const twImages = (m: { twitter?: unknown }) => ((m.twitter as { images?: Img[] })?.images ?? []).map((i) => i.url);

afterEach(() => {
  lang.current = 'en';
});

describe('card addresses per language', () => {
  it('pages with a card of their own point at it, in the page language', () => {
    expect(shareCardPath('es', '/course/3')).toBe('/og/es/course/3');
    expect(shareCardPath('pt', '/study/12')).toBe('/og/pt/study/12');
    expect(shareCardPath('es', '/questions/angry-at-god')).toBe('/og/es/questions/angry-at-god');
    expect(shareCardPath('pt', '/practices/examen')).toBe('/og/pt/practices/examen');
    expect(shareCardPath('en', '/course/3')).toBe('/og/en/course/3');
  });

  it('every other page gets the home card in its language', () => {
    for (const p of ['/', '/library', '/questions', '/course', '/about/what', '/talk']) {
      expect(shareCardPath('es', p), p).toBe('/og/es/home');
      expect(shareCardPath('en', p), p).toBe('/og/en/home');
    }
  });

  it('seo() sets og:image and twitter:image to the same language card, sized and typed', () => {
    for (const l of LANGS) {
      const m = seo('/questions/angry-at-god', l, { title: 'x' });
      expect(ogImages(m)).toEqual([`/og/${l}/questions/angry-at-god`]);
      expect(twImages(m)).toEqual([`/og/${l}/questions/angry-at-god`]);
      const img = (m.openGraph as { images: Img[] }).images[0];
      expect(img).toMatchObject({ width: 1200, height: 630, type: 'image/jpeg', alt: 'x' });
      expect((m.twitter as { card?: string }).card).toBe('summary_large_image');
    }
  });

  const PAGES: [string, string, Record<string, string>, string][] = [
    ['home', '@/app/[lang]/page', {}, 'home'],
    ['course/[n]', '@/app/[lang]/course/[n]/page', { n: '1' }, 'course/1'],
    ['study/[n]', '@/app/[lang]/study/[n]/page', { n: '1' }, 'study/1'],
    ['questions/[slug]', '@/app/[lang]/questions/[slug]/page', { slug: getQuestions('en')[0].slug }, `questions/${getQuestions('en')[0].slug}`],
    ['practices/[slug]', '@/app/[lang]/practices/[slug]/page', { slug: getPractices('en')[0].slug }, `practices/${getPractices('en')[0].slug}`],
    ['questions hub', '@/app/[lang]/questions/page', {}, 'home'],
    ['library', '@/app/[lang]/library/page', {}, 'home'],
  ];
  for (const [name, mod, params, card] of PAGES) {
    it(`${name}: the /es and /pt editions carry their own card, English keeps the English one`, async () => {
      const { generateMetadata } = (await import(/* @vite-ignore */ mod)) as { generateMetadata: (p: unknown) => Promise<{ openGraph?: unknown; twitter?: unknown }> };
      for (const l of LANGS) {
        lang.current = l;
        const m = await generateMetadata({ params: Promise.resolve(params), searchParams: Promise.resolve({}) });
        expect(ogImages(m), `${name} ${l}`).toEqual([`/og/${l}/${card}`]);
        expect(twImages(m), `${name} ${l}`).toEqual([`/og/${l}/${card}`]);
      }
    });
  }

  it('the layout default (pages without seo()) is the home card in the reader language', async () => {
    const { generateMetadata } = await import('@/app/[lang]/layout');
    for (const l of LANGS) {
      lang.current = l;
      const m = await generateMetadata();
      expect(ogImages(m)).toEqual([`/og/${l}/home`]);
      expect(twImages(m)).toEqual([`/og/${l}/home`]);
    }
  });
});

describe('card text', () => {
  it('every page card exists in every language, never blank', () => {
    const params = cardParams();
    expect(params.length).toBe(3 * (1 + getSessions().length + getLessons().length + getQuestions('en').length + getPractices('en').length));
    for (const { lang: l, card } of params) {
      const t = cardText(l, card);
      expect(t, `${l} ${card.join('/')}`).not.toBeNull();
      expect(t!.title.trim(), `${l} ${card.join('/')}`).not.toBe('');
      expect(t!.kicker.trim(), `${l} ${card.join('/')}`).not.toBe('');
    }
  });

  it('a card nobody has a page for is not made', () => {
    expect(cardText('es', ['course', '999'])).toBeNull();
    expect(cardText('es', ['questions', 'no-such-question'])).toBeNull();
    expect(cardText('es', ['library'])).toBeNull();
    expect(cardText('es', ['home', 'x'])).toBeNull();
  });

  it('Spanish and Portuguese cards use the translated titles and kickers', () => {
    const s = getSession(1, 'es')!;
    expect(s.translated).toBe(true);
    expect(cardText('es', ['course', '1'])).toMatchObject({ title: s.title, kicker: expect.stringMatching(/^Ven y ve · Sesión 1 de \d+$/) });
    expect(cardText('pt', ['course', '1'])!.kicker).toMatch(/^Vem e vê · Sessão 1 de \d+$/);
    expect(cardText('es', ['study', '1'])!.kicker).toBe(`En sus propios términos · Lección ${getLesson(1)!.trackPos}`);
    expect(cardText('es', ['home'])!.title).toContain('*Jesús*');
    expect(cardText('es', ['course', '1'])!.title).not.toBe(getSession(1, 'en')!.title);
  });

  it('a missing translation keeps the reader-language kicker and the English title', () => {
    const untranslated = getQuestions('pt').find((q) => !q.translated);
    if (!untranslated) return; // everything is translated: nothing to fall back from
    const t = cardText('pt', ['questions', untranslated.slug])!;
    expect(t.title).toBe(getQuestion(untranslated.slug, 'en')!.title);
    expect(t.kicker).toBe('Uma pergunta difícil, respondida sem rodeios');
  });
});

describe('the card route', () => {
  const route = () => import('@/app/og/[lang]/[...card]/route');
  const get = async (l: string, card: string[]) => (await route()).GET(new Request(`http://localhost/og/${l}/${card.join('/')}`), { params: Promise.resolve({ lang: l, card }) });

  it('renders the Spanish card with the Spanish title, and it differs from the English card', async () => {
    drawn.length = 0;
    const es = Buffer.from(await (await get('es', ['course', '1'])).arrayBuffer());
    const en = Buffer.from(await (await get('en', ['course', '1'])).arrayBuffer());
    expect(drawn[0]).toMatchObject({ lang: 'es', title: getSession(1, 'es')!.title });
    expect(drawn[0].kicker).toContain('Sesión 1');
    expect(drawn[1]).toMatchObject({ lang: 'en', title: getSession(1, 'en')!.title });
    expect(es.subarray(0, 3).toString('hex')).toBe('ffd8ff');
    expect(es.length).toBeLessThan(150 * 1024);
    expect(es.equals(en)).toBe(false);
  });

  it('pre-renders every language and refuses unknown ones', async () => {
    const mod = await route();
    expect(mod.dynamicParams).toBe(false);
    const langs = new Set(mod.generateStaticParams().map((p: { lang: Lang }) => p.lang));
    expect([...langs].sort()).toEqual(['en', 'es', 'pt']);
    await expect(get('fr', ['home'])).rejects.toThrow();
    await expect(get('es', ['course', '999'])).rejects.toThrow();
  });
});
