/**
 * Accessibility sweep (Playwright + axe-core): the key routes, signed out and signed in, in English
 * and Spanish, light and dark, at 390 and 1280px.
 *
 *   npm run build && npx next start -p 3417 &   then   npm run check:a11y
 *
 * On every view it checks:
 * - axe-core finds no WCAG 2.0 / 2.1 / 2.2 A or AA violations (contrast included) on the whole page.
 * - Touch targets: every visible link, button, field, summary and switch is at least 44 x 44px.
 *   Links that sit inside a sentence are exempt (WCAG 2.5.8 "inline"), and so are text fields'
 *   width and the off-screen skip link.
 * - Every confidence label (.conf) starts with a visually hidden "Confidence:" for screen readers.
 * - The page has one h1 and headings never skip a level going down.
 * - Keyboard focus is visible: the first 50 Tab stops each draw a ring (English, light).
 *
 * QUICK=1 runs English light only; A11Y_LANGS=en or es runs one language; ROUTES=/,/talk limits the run (ROUTES=forum: a group's forum); ONLY=axe|target narrows it; JSON=<file> writes every finding.
 * The measures desk is admin-only: start the server with ADMIN_EMAILS including a11y-admin@example.test
 * (or set A11Y_ADMIN). The member-home reminder (HomeNudgeCard) needs a session finished two or more
 * days ago, which a fresh database can't have, so tests/a11y-nudge.test.tsx covers it instead.
 *
 * Signs up a throwaway account on whatever database the server uses, so it runs against a local
 * server only (BASE defaults to http://localhost:3417 and anything else is refused).
 */
import { chromium, type Page } from 'playwright';
import { FORUM_ADMIN, joinGroup, makeGroup, replyTo, report, signInAdmin, startThread } from './forum-fixture.mts';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';

const BASE = process.env.BASE ?? 'http://localhost:3417';
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(BASE)) throw new Error(`check:a11y runs against a local server only, not ${BASE}`);
const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');

const PUBLIC = ['/', '/questions', '/questions/bible-changed', '/course', '/course/1', '/course/3', '/study', '/study/3', '/study/law', '/study/prophecy', '/practices', '/practices/lament', '/study/families/hesed', '/follow', '/follow/rhythm', '/library', '/library/reflections/meek', '/about', '/talk', '/signin', '/signup', '/search?q=forgive', '/join/ABC234', '/does-not-exist'];
const MEMBER = ['/', '/you', '/account', '/course/1', '/course/5', '/course/7', '/study/3', '/study/words?ref=Psalm%2023', '/study/notebook', '/facilitate', '/facilitate/group-kit', '/facilitate/first-night', '/facilitate/first-night/hard-questions'];
// The admin-only desks (measures, suggested edits, content desk, Claude): an account whose email is in the server's ADMIN_EMAILS.
const ADMIN = ['/facilitate/measures', '/facilitate/suggestions', '/facilitate/content', '/facilitate/learners', '/facilitate/claude', '/facilitate/forum-reports', '/facilitate/activity', '/account/second-step'];
const ADMIN_EMAIL = FORUM_ADMIN;
const only = process.env.ROUTES?.split(',').filter(Boolean);
const pick = (list: string[]) => (only ? list.filter((p) => only.includes(p)) : list);
// QUICK=1 for a fast local pass: English, light only.
const QUICK = !!process.env.QUICK;
// A11Y_LANGS=en (or es) runs one language: CI gives each its own machine (check.yml). Empty or unset runs both.
const asked = process.env.A11Y_LANGS?.split(',').filter(Boolean) ?? [];
for (const l of asked) if (l !== 'en' && l !== 'es') throw new Error(`check:a11y: A11Y_LANGS takes en, es or both, not ${l}`);
const LANGS = QUICK ? ['en'] : asked.length ? asked : ['en', 'es'];
const SCHEMES = QUICK ? (['light'] as const) : (['light', 'dark'] as const);
const WIDTHS = [390, 1280];
const MODE = process.env.ONLY ?? 'all';

type Finding = { kind: string; rule: string; where: string; nodes: string[] };
const findings: Finding[] = [];

async function axe(page: Page, where: string) {
  if ((await page.evaluate(() => typeof (window as unknown as { axe?: unknown }).axe)) === 'undefined') await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    // @ts-expect-error axe is injected above
    const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'], resultTypes: ['violations'] });
    return r.violations.map((v: { id: string; nodes: { target: string[]; failureSummary?: string }[] }) => ({
      id: v.id,
      nodes: v.nodes.map((n) => `${n.target.join(' ')}${v.id === 'color-contrast' ? ` (${(n.failureSummary ?? '').split('\n').pop()?.trim().slice(0, 90)})` : ''}`),
    }));
  });
  for (const v of violations) findings.push({ kind: 'axe', rule: v.id, where, nodes: v.nodes });
}

/** 44px targets, the sr-only confidence prefix, and heading order. */
async function craft(page: Page, where: string) {
  const r = await page.evaluate(() => {
    const visible = (e: Element) => {
      const s = getComputedStyle(e);
      const b = e.getBoundingClientRect();
      return s.visibility !== 'hidden' && s.display !== 'none' && b.width > 0 && b.height > 0 && !e.closest('[hidden], [inert], [aria-hidden=true], dialog:not([open])');
    };
    const name = (e: Element) => {
      const cls = String((e as HTMLElement).className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
      const txt = (e.getAttribute('aria-label') || e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
      const href = e.getAttribute('href');
      return `<${e.tagName.toLowerCase()}${cls ? '.' + cls : ''}${href ? ` href=${href.slice(0, 40)}` : ''}> "${txt}"`;
    };
    // A link inside running text: inline, and its block holds more text than the link itself.
    const inline = (e: Element) => {
      if (getComputedStyle(e).display !== 'inline') return false;
      let p = e.parentElement;
      while (p && getComputedStyle(p).display === 'inline') p = p.parentElement;
      if (!p) return false;
      return (p.textContent ?? '').trim().length > (e.textContent ?? '').trim().length + 1;
    };
    // The tap area: the element's box, grown by an absolutely positioned ::before / ::after (the
    // stretched-link and hit-slop patterns the app uses, e.g. .entry-link and .session-tag).
    const hitBox = (e: Element) => {
      const b = e.getBoundingClientRect();
      let { left, top, right, bottom } = b;
      for (const pseudo of ['::before', '::after']) {
        const s = getComputedStyle(e, pseudo);
        if (s.content === 'none' || s.content === 'normal' || s.position !== 'absolute' || s.display === 'none' || s.pointerEvents === 'none') continue;
        let cb: Element | null = e;
        while (cb && cb !== document.body && getComputedStyle(cb).position === 'static') cb = cb.parentElement;
        const c = (cb ?? document.body).getBoundingClientRect();
        const px = (v: string) => (v.endsWith('px') ? parseFloat(v) : NaN);
        const [t, r, btm, l] = [px(s.top), px(s.right), px(s.bottom), px(s.left)];
        if ([t, r, btm, l].some(Number.isNaN)) continue;
        left = Math.min(left, c.left + l);
        top = Math.min(top, c.top + t);
        right = Math.max(right, c.right - r);
        bottom = Math.max(bottom, c.bottom - btm);
      }
      return { width: right - left, height: bottom - top };
    };
    const small: string[] = [];
    const seen = new Set<Element>();
    for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button], [role=tab], [role=switch], [role=option], [tabindex="0"]')) {
      if (!visible(e) || inline(e)) continue;
      if (e.classList.contains('skip-link') || e.closest('.sr-only')) continue;
      // A checkbox or radio counts with its label.
      let t: Element = e;
      if ((e as HTMLInputElement).type === 'checkbox' || (e as HTMLInputElement).type === 'radio') t = e.closest('label') ?? e;
      if (seen.has(t)) continue;
      seen.add(t);
      const b = hitBox(t);
      const field = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && !/checkbox|radio/.test((t as HTMLInputElement).type);
      // Allow half a pixel for subpixel rounding.
      if (b.height < 43.5 || (!field && b.width < 43.5)) small.push(`${name(t)} ${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    const conf = [...document.querySelectorAll('.conf')].filter((c) => !c.querySelector('.sr-only')).map(name);
    const hs = [...document.querySelectorAll('h1, h2, h3, h4, h5, h6')].filter(visible).map((h) => Number(h.tagName[1]));
    const skips: string[] = [];
    for (let i = 1; i < hs.length; i++) if (hs[i] > hs[i - 1] + 1) skips.push(`h${hs[i - 1]} -> h${hs[i]}`);
    const h1 = [...document.querySelectorAll('h1')].filter(visible).length;
    return { small, conf, skips, h1 };
  });
  if (r.small.length && MODE !== 'axe') findings.push({ kind: 'target', rule: 'target-44', where, nodes: r.small });
  if (r.conf.length) findings.push({ kind: 'craft', rule: 'confidence-prefix', where, nodes: r.conf });
  if (r.skips.length) findings.push({ kind: 'craft', rule: 'heading-order', where, nodes: r.skips });
  if (r.h1 !== 1) findings.push({ kind: 'craft', rule: 'one-h1', where, nodes: [`${r.h1} h1 elements`] });
}

/** Keyboard focus is visible: Tab through the first 50 stops and look for a ring on each. */
async function focusRings(page: Page, where: string) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const bad = new Set<string>();
  for (let i = 0; i < 50; i++) {
    await page.keyboard.press('Tab');
    const miss = await page.evaluate(() => {
      const a = document.activeElement as HTMLElement | null;
      if (!a || a === document.body) return 'end';
      const b = a.getBoundingClientRect();
      if (b.width === 0 && b.height === 0) return null;
      const ring = (e: Element) => {
        const s = getComputedStyle(e);
        return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || (s.boxShadow !== 'none' && e === a);
      };
      // The ring may be drawn on a wrapper (a stretched link's card, a field's label).
      let e: Element | null = a;
      for (let up = 0; e && up < 6; up++, e = e.parentElement) if (ring(e)) return null;
      const cls = String(a.className || '').split(/\s+/).filter(Boolean).slice(0, 2).join('.');
      return `<${a.tagName.toLowerCase()}${cls ? '.' + cls : ''}> "${(a.getAttribute('aria-label') || a.textContent || '').trim().slice(0, 30)}"`;
    });
    if (miss === 'end') break;
    if (miss) bad.add(miss);
  }
  if (bad.size) findings.push({ kind: 'craft', rule: 'focus-visible', where, nodes: [...bad] });
}

const browser = await chromium.launch();
const ctx = await browser.newContext({ reducedMotion: 'reduce' });
const page = await ctx.newPage();
let views = 0;

async function sweep(who: string, routes: string[]) {
  for (const lang of LANGS) {
    await ctx.addCookies([{ name: 'enc_lang', value: lang, url: BASE }]);
    for (const scheme of SCHEMES) {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      for (const width of WIDTHS) {
        await page.setViewportSize({ width, height: 900 });
        for (const path of routes) {
          const where = `${who} ${lang} ${scheme} ${width} ${path}`;
          views++;
          // One retry: a client redirect or late navigation can swap the document mid-check.
          for (let attempt = 0; ; attempt++) {
            try {
              await page.goto(BASE + path, { waitUntil: 'load' });
              // A page under a loading boundary (/you, /account) streams in after its skeleton: wait for its
              // heading. One that never comes is still reported below, as one-h1.
              await page.locator('h1').first().waitFor({ timeout: 5000 }).catch(() => {});
              await page.waitForTimeout(150);
              if (MODE !== 'target') await axe(page, where);
              await craft(page, where);
              if (lang === 'en' && scheme === 'light' && MODE !== 'axe' && MODE !== 'target') await focusRings(page, where);
              break;
            } catch (e) {
              if (attempt) throw new Error(`${where}: ${(e as Error).message}`);
            }
          }
        }
      }
    }
  }
}

await sweep('out', pick(PUBLIC));
// A group with a conversation in it. Its ids aren't known ahead, so ROUTES=forum asks for these screens.
const wantForum = !only || only.includes('forum');
let group: { id: number; code: string } | null = null;
let thread = 0;
if (wantForum) {
  const a = await (await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US' })).newPage();
  if (await signInAdmin(a, BASE)) {
    group = await makeGroup(a, BASE, `A11y group ${Date.now().toString(36)}`);
    thread = await startThread(a, BASE, group.id, 'What stayed with you?', 'The father running. See https://example.org for the painting.', 3);
  } else findings.push({ kind: 'craft', rule: 'admin-account', where: 'forum', nodes: [`${ADMIN_EMAIL} is not an admin: start the server with ADMIN_EMAILS including it`] });
}
const member = pick(MEMBER);
if (member.length || group) {
  await ctx.addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`${BASE}/signup?next=/account`);
  await page.fill('input[name=name]', 'A11y Check');
  await page.fill('input[name=email]', `a11y-${Date.now()}@example.test`);
  await page.fill('input[name=password]', `a11y-check-${Date.now()}`);
  await page.check('input[name=consent]');
  await Promise.all([page.waitForURL((u) => u.pathname === '/account'), page.locator('form button[class*=btn]').last().click()]);
  if (group) {
    await page.setViewportSize({ width: 1280, height: 900 });
    await joinGroup(page, BASE, group.code);
    await replyTo(page, BASE, group.id, thread, 'The son had a speech ready, and never got to finish it.');
    await report(page, BASE, group.id, thread, 'other', 'Just checking');
    member.push(`/groups/${group.id}`, `/groups/${group.id}/new`, `/groups/${group.id}/${thread}`, `/groups/${group.id}/leave`, '/groups/posts');
  }
  await sweep('member', member);
}

const admin = pick(ADMIN);
if (admin.length) {
  await ctx.clearCookies();
  await ctx.addCookies([{ name: 'enc_lang', value: 'en', url: BASE }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  if (!(await signInAdmin(page, BASE))) findings.push({ kind: 'craft', rule: 'admin-account', where: ADMIN_EMAIL, nodes: ['could not sign up or sign in the admin account'] });
  else {
    const res = await page.goto(BASE + admin[0]);
    if (new URL(page.url()).pathname !== admin[0] || !res?.ok())
      findings.push({ kind: 'craft', rule: 'admin-account', where: admin[0], nodes: [`${ADMIN_EMAIL} is not an admin: start the server with ADMIN_EMAILS including it`] });
    else await sweep('admin', admin);
  }
}
// A theme chosen by hand survives a language switch. / and /es are one layout, so the switch mounts <html>
// again and the data-theme the head script set was cleared: a reader on Light dropped to the device's dark
// until a reload (2026-12-21). Checked on every painted frame, so a flash of the wrong theme fails too.
if (!only) {
  const c = await browser.newContext({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark', reducedMotion: 'reduce' });
  await c.addInitScript(() => { try { localStorage.setItem('enc-theme', 'light'); } catch {} });
  const p = await c.newPage();
  await p.goto(`${BASE}/`, { waitUntil: 'load' });
  await p.evaluate(() => {
    const w = window as unknown as { __themes: (string | null)[] };
    w.__themes = [];
    const tick = () => { w.__themes.push(document.documentElement.dataset.theme ?? null); requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  // The button does nothing until the page has hydrated, so press it until the address changes.
  for (let i = 0; i < 8 && !new URL(p.url()).pathname.startsWith('/es'); i++) {
    await p.locator('button[lang="es"]').first().evaluate((b) => (b as HTMLButtonElement).click());
    await p.waitForURL((u) => u.pathname.startsWith('/es'), { timeout: 4000 }).catch(() => {});
  }
  await p.waitForTimeout(600);
  const seen = await p.evaluate(() => ({
    path: location.pathname,
    now: document.documentElement.dataset.theme ?? null,
    frames: (window as unknown as { __themes?: (string | null)[] }).__themes ?? null,
  }));
  await c.close();
  // No frame list means the switch loaded a new document: the head script covers that, so only the end state counts.
  const wrong = seen.frames ? seen.frames.filter((t) => t !== 'light').length : 0;
  if (!seen.path.startsWith('/es') || seen.now !== 'light' || wrong !== 0) {
    await browser.close();
    console.error(`\nTheme lost on a language switch: chose Light on a dark device, switched to Spanish, and ended on ${seen.path} with data-theme=${seen.now}; ${wrong} of ${seen.frames?.length ?? 0} frames were not Light.`);
    process.exit(1);
  }
}
await browser.close();

if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(findings, null, 1));

// Group by rule, then by the element, so one shared component reads as one line, not 200.
const byRule = new Map<string, { views: Set<string>; nodes: Map<string, Set<string>> }>();
for (const f of findings) {
  const k = `${f.kind}:${f.rule}`;
  const g = byRule.get(k) ?? { views: new Set(), nodes: new Map() };
  g.views.add(f.where);
  for (const n of f.nodes) {
    const key = n.replace(/ \d+x\d+$/, '');
    const s = g.nodes.get(key) ?? new Set();
    s.add(f.where);
    g.nodes.set(key, s);
  }
  byRule.set(k, g);
}
const axeCount = findings.filter((f) => f.kind === 'axe').reduce((n, f) => n + f.nodes.length, 0);
const targetCount = findings.filter((f) => f.kind === 'target').reduce((n, f) => n + f.nodes.length, 0);
if (findings.length) {
  for (const [k, g] of byRule) {
    console.error(`\n${k}: ${g.views.size} views`);
    for (const [n, w] of [...g.nodes].sort((a, b) => b[1].size - a[1].size).slice(0, 12)) console.error(`  ${n}  [${w.size}x, e.g. ${[...w][0]}]`);
    if (g.nodes.size > 12) console.error(`  ...and ${g.nodes.size - 12} more`);
  }
  console.error(`\nA11y: ${axeCount} axe violation nodes, ${targetCount} small targets, ${findings.length} findings over ${views} views.`);
  process.exit(1);
}
console.log(`A11y OK: ${views} views (signed out + member, ${LANGS.join('/')}, ${SCHEMES.join('/')}, ${WIDTHS.join('/')}px), axe WCAG 2.2 AA clean, targets 44px.`);
