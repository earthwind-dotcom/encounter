import { readFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { LANG_HEADER, isBot, isLocalizable, languageAlternates, lhref, localizeLinks, preferredPrefix, splitLang, twinHref } from '@/lib/lang-url';
import { seo } from '@/lib/seo';
import { MISSING_HEADER } from '@/lib/not-found-route';

/**
 * Language in the address (F195, F90, F85, F72, F229): /es and /pt editions of every public page,
 * English bare, the private pages untouched.
 */

const read = (p: string) => readFileSync(path.resolve(__dirname, '..', p), 'utf8');

describe('lhref and friends', () => {
  it('prefixes public pages and leaves English, private pages and other sites alone', () => {
    expect(lhref('es', '/')).toBe('/es');
    expect(lhref('pt', '/questions/angry-at-god')).toBe('/pt/questions/angry-at-god');
    expect(lhref('es', '/course/3#notes')).toBe('/es/course/3#notes');
    expect(lhref('es', '/search?q=paz')).toBe('/es/search?q=paz');
    expect(lhref('en', '/questions')).toBe('/questions');
    for (const p of ['/you', '/account', '/talk', '/facilitate', '/follow', '/follow/rhythm', '/signin?next=/course', '/study/notebook', '/study/words', '/api/me', 'https://example.org/x', '//evil.example/x', 'mailto:a@b.c'])
      expect(lhref('es', p), p).toBe(p);
    expect(lhref('es', '/es/questions')).toBe('/es/questions'); // already localized: idempotent
  });

  it('splits a prefix off, only for es and pt', () => {
    expect(splitLang('/es')).toEqual({ lang: 'es', path: '/', prefixed: true });
    expect(splitLang('/pt/study/1')).toEqual({ lang: 'pt', path: '/study/1', prefixed: true });
    expect(splitLang('/estudio')).toEqual({ lang: 'en', path: '/estudio', prefixed: false });
    expect(splitLang('/questions')).toEqual({ lang: 'en', path: '/questions', prefixed: false });
  });

  it('gives the twin of the current page in another language', () => {
    expect(twinHref('/es/questions/angry-at-god', 'en')).toBe('/questions/angry-at-god');
    expect(twinHref('/questions/angry-at-god?x=1', 'pt')).toBe('/pt/questions/angry-at-god?x=1');
    expect(twinHref('/es', 'pt')).toBe('/pt');
    expect(twinHref('/you', 'es')).toBe('/you');
  });

  it('knows which pages have editions', () => {
    for (const p of ['/', '/questions', '/questions/x', '/course', '/course/2', '/course/pathway/offer', '/study', '/study/4', '/study/families', '/study/families/hesed', '/library', '/library/roots', '/library/roots/x', '/practices/lament', '/about/what', '/privacy', '/search'])
      expect(isLocalizable(p), p).toBe(true);
    for (const p of ['/you', '/account', '/talk', '/facilitate', '/facilitate/pathway/overview', '/follow', '/follow/threshold', '/signin', '/signup', '/join/ABC', '/course/complete', '/study/notebook'])
      expect(isLocalizable(p), p).toBe(false);
  });

  it('points rendered links at the same edition', () => {
    const html = '<p><a href="/questions/x">x</a> <a class="k" href="/you">you</a> <a href="https://e.org/">e</a></p>';
    expect(localizeLinks('es', html)).toBe('<p><a href="/es/questions/x">x</a> <a class="k" href="/you">you</a> <a href="https://e.org/">e</a></p>');
    expect(localizeLinks('en', html)).toBe(html);
  });

  it('reads the preference from the cookie first, then the browser', () => {
    expect(preferredPrefix('es', 'en-US')).toBe('es');
    expect(preferredPrefix('en', 'es-MX')).toBeNull();
    expect(preferredPrefix(undefined, 'es-MX,es;q=0.9')).toBe('es');
    // Portuguese isn't offered yet: a Portuguese preference reads as English.
    expect(preferredPrefix(undefined, 'pt-BR,pt;q=0.9')).toBeNull();
    expect(preferredPrefix('pt', 'pt-BR')).toBeNull();
    expect(preferredPrefix(undefined, 'fr-FR,en;q=0.5')).toBeNull();
    expect(preferredPrefix(undefined, null)).toBeNull();
  });

  it('treats crawlers and link previews as bots', () => {
    for (const ua of ['Mozilla/5.0 (compatible; Googlebot/2.1)', 'WhatsApp/2.23', 'facebookexternalhit/1.1', 'Mozilla/5.0 (compatible; bingbot/2.0)', '', null]) expect(isBot(ua), String(ua)).toBe(true);
    expect(isBot('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1')).toBe(false);
  });
});

describe('hreflang, canonical and og:url', () => {
  afterEach(() => vi.unstubAllEnvs());
  const SITE = 'https://encounter.example';

  it('lists every edition plus x-default, and the page canonicals to itself', () => {
    vi.stubEnv('SITE_URL', SITE);
    const m = seo('/questions/angry-at-god', 'es');
    expect(m.alternates?.canonical).toBe(`${SITE}/es/questions/angry-at-god`);
    expect(m.alternates?.languages).toEqual({
      en: `${SITE}/questions/angry-at-god`,
      'es-MX': `${SITE}/es/questions/angry-at-god`,
      'x-default': `${SITE}/questions/angry-at-god`,
    });
    expect((m.openGraph as { url?: string }).url).toBe(`${SITE}/es/questions/angry-at-god`);
  });

  it('leaves untranslated editions out, and an English fallback canonicals to the English page', () => {
    vi.stubEnv('SITE_URL', SITE);
    const m = seo('/questions/x', 'pt', { editions: ['en', 'es'] });
    expect(m.alternates?.canonical).toBe(`${SITE}/questions/x`);
    expect(Object.keys(m.alternates?.languages ?? {})).toEqual(['en', 'es-MX', 'x-default']);
    expect((m.openGraph as { url?: string }).url).toBe(`${SITE}/pt/questions/x`);
  });

  it('gives private pages no alternates', () => {
    vi.stubEnv('SITE_URL', SITE);
    expect(seo('/talk', 'es').alternates).toEqual({ canonical: `${SITE}/talk` });
  });

  it('builds alternates from bare paths', () => {
    expect(languageAlternates('/', ['en', 'es', 'pt'])).toEqual({ en: '/', 'es-MX': '/es', 'x-default': '/' });
  });

  it('every content page passes its real editions', () => {
    for (const p of ['src/app/[lang]/questions/[slug]/page.tsx', 'src/app/[lang]/practices/[slug]/page.tsx', 'src/app/[lang]/course/[n]/page.tsx', 'src/app/[lang]/study/[n]/page.tsx', 'src/app/[lang]/study/families/[slug]/page.tsx'])
      expect(read(p), p).toContain('editions: editionsOf(');
  });
});

describe('the sitemap', () => {
  it('lists every public page in each language it is written in, with alternates', async () => {
    vi.stubEnv('SITE_URL', 'https://encounter.example');
    vi.resetModules();
    const { default: sitemap } = await import('@/app/sitemap');
    const map = sitemap();
    const urls = map.map((e) => e.url.replace(/^https?:\/\/[^/]+/, ''));
    expect(urls.some((u) => u === '/pt' || u.startsWith('/pt/'))).toBe(false);
    for (const u of ['/', '/es', '/questions', '/es/questions', '/course/1', '/es/course/1', '/talk']) expect(urls, u).toContain(u);
    expect(urls).not.toContain('/es/talk');
    const home = map.find((e) => e.url.endsWith('/es'));
    expect(Object.keys(home?.alternates?.languages ?? {})).toEqual(['en', 'es-MX', 'x-default']);
    expect(new Set(urls).size).toBe(urls.length);
    vi.unstubAllEnvs();
  });

  it("gives each content page its own edition's updated date as lastModified, and app pages none", async () => {
    vi.stubEnv('SITE_URL', 'https://encounter.example');
    vi.resetModules();
    const { default: sitemap } = await import('@/app/sitemap');
    const { getQuestion, getSession } = await import('@/lib/content');
    const { getPractice } = await import('@/lib/practices');
    const map = sitemap();
    const at = (u: string) => map.find((e) => e.url === `https://encounter.example${u}`);
    expect(at('/questions/hell')?.lastModified).toBe(getQuestion('hell', 'en')!.updated);
    expect(at('/es/questions/hell')?.lastModified).toBe(getQuestion('hell', 'es')!.updated);
    expect(at('/course/1')?.lastModified).toBe(getSession(1, 'en')!.updated);
    expect(at('/practices/lament')?.lastModified).toBe(getPractice('lament', 'en')!.updated);
    for (const u of ['/', '/questions', '/talk', '/privacy']) expect(at(u), u).not.toHaveProperty('lastModified');
    const dated = map.filter((e) => e.lastModified);
    expect(dated.length).toBeGreaterThan(40);
    for (const e of dated) expect(String(e.lastModified), e.url).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    vi.unstubAllEnvs();
  });
});

describe('the proxy', () => {
  const run = async (url: string, init: { headers?: Record<string, string>; cookie?: string } = {}) => {
    const { proxy } = await import('@/proxy');
    const headers = new Headers(init.headers);
    if (init.cookie) headers.set('cookie', init.cookie);
    if (!headers.has('user-agent')) headers.set('user-agent', 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Safari/604.1');
    return proxy(new NextRequest(new URL(url, 'http://localhost:3000'), { headers }));
  };
  const rewrittenTo = (res: Response) => res.headers.get('x-middleware-rewrite');
  const passedHeader = (res: Response, name: string) => res.headers.get(`x-middleware-request-${name}`);

  it('rewrites /es and /pt onto the [lang] route tree and passes the language', async () => {
    const res = await run('/es/questions/angry-at-god');
    expect(new URL(rewrittenTo(res)!).pathname).toBe('/es/questions/angry-at-god');
    expect(passedHeader(res, LANG_HEADER)).toBe('es');
    const home = await run('/es');
    expect(new URL(rewrittenTo(home)!).pathname).toBe('/es');
    expect(passedHeader(home, LANG_HEADER)).toBe('es');
    // A bare public page is the English edition; a private page is in the reader's saved language.
    expect(new URL(rewrittenTo(await run('/questions/angry-at-god'))!).pathname).toBe('/en/questions/angry-at-god');
    expect(new URL(rewrittenTo(await run('/'))!).pathname).toBe('/en');
    expect(new URL(rewrittenTo(await run('/you', { cookie: 'enc_lang=es' }))!).pathname).toBe('/es/you');
    // A saved Portuguese choice reads as English until Portuguese is offered.
    expect(new URL(rewrittenTo(await run('/you', { cookie: 'enc_lang=pt' }))!).pathname).toBe('/en/you');
    expect(new URL(rewrittenTo(await run('/you', { headers: { 'accept-language': 'es-MX,es;q=0.9' } }))!).pathname).toBe('/es/you');
    expect(new URL(rewrittenTo(await run('/you'))!).pathname).toBe('/en/you');
  });

  it('marks a bare public page English, and drops a language header sent by the browser', async () => {
    const res = await run('/questions', { headers: { [LANG_HEADER]: 'pt' } });
    expect(passedHeader(res, LANG_HEADER)).toBe('en');
    const priv = await run('/you', { headers: { [LANG_HEADER]: 'pt' } });
    expect(passedHeader(priv, LANG_HEADER)).toBeNull();
  });

  it('keeps the 404 check working under a prefix', async () => {
    const res = await run('/es/questions/no-such-thing');
    expect(new URL(rewrittenTo(res)!).pathname).toBe('/es/_missing');
    expect(passedHeader(res, MISSING_HEADER)).toBe('page');
    expect(passedHeader(res, LANG_HEADER)).toBe('es');
  });

  it('sends a reader with a Spanish or Portuguese preference to their edition, once', async () => {
    const res = await run('/questions/angry-at-god?utm=ig', { cookie: 'enc_lang=es' });
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get('location')!).pathname + new URL(res.headers.get('location')!).search).toBe('/es/questions/angry-at-god?utm=ig');
    // The prefixed page itself never redirects again.
    expect((await run('/es/questions/angry-at-god', { cookie: 'enc_lang=es' })).status).toBe(200);
    // Browser language counts only when no choice was made.
    expect((await run('/', { headers: { 'accept-language': 'es-MX' } })).headers.get('location')).toMatch(/\/es$/);
    expect((await run('/', { cookie: 'enc_lang=en', headers: { 'accept-language': 'es-MX' } })).status).toBe(200);
    expect((await run('/', { headers: { 'accept-language': 'pt-BR' } })).status).toBe(200);
  });

  it('sends a Portuguese address to the English page while Portuguese is not offered', async () => {
    for (const [from, to] of [['/pt', '/'], ['/pt/questions/angry-at-god', '/questions/angry-at-god'], ['/pt/course/1', '/course/1']]) {
      const res = await run(from);
      expect(res.status, from).toBe(307);
      expect(new URL(res.headers.get('location')!).pathname, from).toBe(to);
    }
  });

  it('never redirects crawlers, client navigations or private pages', async () => {
    expect((await run('/questions', { cookie: 'enc_lang=es', headers: { 'user-agent': 'Googlebot/2.1' } })).status).toBe(200);
    expect((await run('/questions', { cookie: 'enc_lang=es', headers: { rsc: '1' } })).status).toBe(200);
    for (const p of ['/you', '/account', '/talk', '/facilitate', '/follow']) expect((await run(p, { cookie: 'enc_lang=es' })).status, p).toBe(200);
  });

  it('folds /en into the bare address and drops a prefix on pages without editions', async () => {
    const en = await run('/en/questions');
    expect(en.status).toBe(308);
    expect(new URL(en.headers.get('location')!).pathname).toBe('/questions');
    const you = await run('/es/you');
    expect(you.status).toBe(308);
    expect(new URL(you.headers.get('location')!).pathname).toBe('/you');
  });
});
