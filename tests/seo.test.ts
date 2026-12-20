import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canonicalUrl, HOME_TITLE, OG_LOCALE, seo } from '@/lib/seo';

const user = vi.hoisted(() => ({ current: null as null | { id: number } }));
vi.mock('@/lib/session', () => ({ getCurrentUser: async () => user.current }));

// Every page lives under [lang] (the proxy's internal language segment); signed-in/ holds the
// cached pages' twins, which re-export them (src/lib/public-cache.ts).
const APP = path.resolve(__dirname, '../src/app/[lang]');
const pages = (dir = APP): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (dir === APP && f === 'signed-in') return [];
    return statSync(p).isDirectory() ? pages(p) : f === 'page.tsx' ? [p] : [];
  });
const rel = (p: string) => path.relative(APP, p);

describe('seo()', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('gives one absolute canonical and og:url per page, with no query or trailing slash', () => {
    vi.stubEnv('SITE_URL', 'https://encounter.example/');
    expect(canonicalUrl('/questions/did-jesus-exist?utm_source=ig&igsh=x')).toBe('https://encounter.example/questions/did-jesus-exist');
    expect(canonicalUrl('/library/roots/')).toBe('https://encounter.example/library/roots');
    expect(canonicalUrl('/')).toBe('https://encounter.example/');
    const m = seo('/questions/did-jesus-exist', 'en', { title: 'Did Jesus exist?', type: 'article' });
    expect(m.alternates?.canonical).toBe('https://encounter.example/questions/did-jesus-exist');
    expect(m.openGraph).toMatchObject({ url: 'https://encounter.example/questions/did-jesus-exist', siteName: 'Encounter', type: 'article', title: 'Did Jesus exist?' });
  });

  it('names the page language in og:locale and the others as alternates', () => {
    expect(OG_LOCALE).toEqual({ en: 'en_US', es: 'es_MX', pt: 'pt_BR' });
    expect(seo('/', 'es').openGraph).toMatchObject({ locale: 'es_MX', alternateLocale: ['en_US'] });
    expect(seo('/', 'en').openGraph).toMatchObject({ locale: 'en_US', alternateLocale: ['es_MX'] });
  });

  it('keeps signed-out gated views out of the index but follows their links', () => {
    expect(seo('/course/2', 'en', { gated: true }).robots).toEqual({ index: false, follow: true });
    expect(seo('/course/1', 'en').robots).toBeUndefined();
  });

  it('gives the home page a title someone could search for, in every language', () => {
    for (const t of Object.values(HOME_TITLE)) {
      expect(t).toMatch(/^Encounter: /);
      expect(t).toMatch(/Jesus|Jesús/);
    }
  });
});

describe('isGatedView', () => {
  it('is true only for a signed-out viewer on a page that needs an account', async () => {
    const { isGatedView } = await import('@/lib/seo-server');
    user.current = null;
    expect(await isGatedView('/course/2')).toBe(true);
    expect(await isGatedView('/library/roots/some-article')).toBe(true);
    expect(await isGatedView('/course/1')).toBe(false);
    expect(await isGatedView('/questions/did-jesus-exist')).toBe(false);
    user.current = { id: 1 };
    expect(await isGatedView('/course/2')).toBe(false);
  });
});

describe('routes, for crawlers', () => {
  it('has no top-level loading boundary, so <main> carries the page and notFound() can send a 404', () => {
    expect(existsSync(path.join(APP, 'loading.tsx'))).toBe(false);
    // A skeleton would answer 200 before the forum's 404, telling an outsider the group is real.
    expect(pages().filter((p) => rel(p).startsWith('groups/')).length).toBeGreaterThan(3);
    for (const d of ['groups', 'groups/[id]', 'groups/[id]/[thread]']) expect(existsSync(path.join(APP, d, 'loading.tsx')), d).toBe(false);
    // Only member segments stream a skeleton.
    for (const d of ['account', 'facilitate/groups', 'study/notebook', 'study/words']) expect(existsSync(path.join(APP, d, 'loading.tsx')), d).toBe(true);
    for (const d of ['questions', 'practices', 'course', 'study', 'library', 'about', 'facilitate']) expect(existsSync(path.join(APP, d, 'loading.tsx')), d).toBe(false);
  });

  it('returns a real 404 for unknown slugs on every content route', () => {
    // Routes keyed by database rows (a group's join code or id) can't list their params at build
    // time; they must call notFound() for a row that isn't there.
    const byRow = (r: string) => r.startsWith('join/') || r.startsWith('facilitate/groups/') || r.startsWith('facilitate/learners/') || r.startsWith('groups/');
    const dynamic = pages().filter((p) => /\[[^\]]+\]/.test(rel(p)) && !rel(p).startsWith('reset/') && !byRow(rel(p)));
    expect(dynamic.length).toBeGreaterThanOrEqual(10);
    for (const p of pages().filter((p) => byRow(rel(p)) && /\[/.test(rel(p)))) expect(readFileSync(p, 'utf8'), rel(p)).toMatch(/notFound\(\)|await requireForum\(/); // requireForum (src/lib/forum-page.ts) calls it
    for (const p of dynamic) {
      const src = readFileSync(p, 'utf8');
      expect(src, rel(p)).toMatch(/export function generateStaticParams/);
      expect(src, rel(p)).toMatch(/export const dynamicParams = false;/);
    }
  });

  it('builds every page title in the reader language (no static English metadata)', () => {
    for (const p of pages()) {
      const src = readFileSync(p, 'utf8');
      expect(src, rel(p)).not.toMatch(/export const metadata\b/);
      const meta = src.match(/export async function generateMetadata[\s\S]*?\n\}/)?.[0];
      if (meta) expect(meta, rel(p)).toMatch(/getLang\(\)/);
    }
  });

  it('gives every indexable content page a canonical URL', () => {
    for (const p of pages()) {
      const src = readFileSync(p, 'utf8');
      const meta = src.match(/export async function generateMetadata[\s\S]*?\n\}/)?.[0];
      if (!meta || /index: false/.test(meta) || /redirect\(/.test(src)) continue;
      expect(meta, rel(p)).toMatch(/seo\(/);
    }
  });
});
