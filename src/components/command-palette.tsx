'use client';

import { lhref } from '@/lib/lang-url';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, BookOpen, BookOpenText, CornerDownLeft, DoorOpen, GraduationCap, HelpCircle, Home, Info, Languages, Library, Loader2, LockKeyhole, MessageCircle, NotebookPen, Search, Settings, Sunrise, User, Users, WifiOff, Sprout } from 'lucide-react';
import { canOpen } from '@/lib/access';
import { pick, type Lang } from '@/lib/i18n';

interface Hit { href: string; section: string; title: string; snippet: string; locked?: boolean }
interface Item { href: string; title: string; section: string; snippet?: string; icon?: React.ReactNode; locked?: boolean }

const COPY = {
  placeholder: { en: 'Search questions, sessions and the library…', es: 'Busca preguntas, sesiones y la biblioteca…', pt: 'Busque perguntas, sessões e a biblioteca…' },
  jump: { en: 'Go to', es: 'Ir a', pt: 'Ir para' },
  results: { en: 'Results', es: 'Resultados', pt: 'Resultados' },
  none: { en: 'Nothing matched. Try fewer words.', es: 'No hubo coincidencias. Prueba con menos palabras.', pt: 'Nada encontrado. Tente menos palavras.' },
  all: { en: 'See every result for', es: 'Ver todos los resultados de', pt: 'Ver todos os resultados de' },
  search: { en: 'Search', es: 'Buscar', pt: 'Buscar' },
  page: { en: 'Page', es: 'Página', pt: 'Página' },
  open: { en: 'to open', es: 'para abrir', pt: 'para abrir' },
  move: { en: 'to move', es: 'para moverte', pt: 'para mover' },
  free: { en: 'free account', es: 'cuenta gratis', pt: 'conta grátis' },
  searching: { en: 'Searching', es: 'Buscando', pt: 'Buscando' },
  failed: { en: 'Search isn’t available right now. Try again in a moment.', es: 'La búsqueda no está disponible ahora. Intenta de nuevo en un momento.', pt: 'A busca não está disponível agora. Tente de novo daqui a pouco.' },
};

/** The term in a snippet, marked; the snippet itself is plain text, never HTML. */
function Snippet({ text, term }: { text: string; term: string }) {
  const t = term.trim().split(/\s+/)[0]?.toLowerCase() ?? '';
  const fold = (x: string) => x.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const i = t.length > 1 ? fold(text).indexOf(fold(t)) : -1;
  if (i < 0) return <>{text}</>;
  // One line only: start a few words before the match so the marked term is always visible.
  const from = i > 36 ? text.indexOf(' ', i - 36) + 1 || i - 36 : 0;
  const lead = (from > 0 ? '…' : '') + text.slice(from, i);
  return <>{lead}<mark>{text.slice(i, i + t.length)}</mark>{text.slice(i + t.length)}</>;
}

/**
 * Site-wide quick search. Opens with ⌘K / Ctrl+K or the header button (no bare "/": a single-key
 * shortcut fails WCAG 2.1.4 for speech-input users, F184). Uses a native <dialog>, so focus
 * trapping, Escape and the top layer come from the browser.
 *
 * While a newer query is pending the last results stay on screen, dimmed, and the list keeps its
 * height, so the dialog never collapses and flickers on each keystroke (F147). "Searching" only
 * shows when a search takes longer than 400ms.
 */
export function CommandPalette({ lang, links, signedIn = false }: { lang: Lang; links: { href: string; label: string; keywords?: string }[]; signedIn?: boolean }) {
  const c = (k: keyof typeof COPY) => pick(COPY[k], lang);
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [result, setResult] = useState<{ term: string; hits: Hit[] | null } | null>(null);
  // Results only count for the query that produced them, so stale hits never flash.
  const term = q.trim();
  const fresh = result && result.term === term && term.length >= 2 ? result : null;
  const hits = fresh?.hits ?? null;
  const failed = !!fresh && fresh.hits === null;
  const pending = term.length >= 2 && !fresh;
  // The last results that came back, shown (dimmed) while a newer query is on its way.
  const stale = pending && result?.hits && result.term.length >= 2 ? result : null;
  const shown = fresh ?? stale;
  const [active, setActive] = useState(0);
  const [slow, setSlow] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const [floor, setFloor] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (!pending) return;
    const id = setTimeout(() => setSlow(true), 400);
    return () => {
      clearTimeout(id);
      setSlow(false);
    };
  }, [pending, term]);

  const open = useCallback(() => {
    const d = dialog.current;
    if (!d || d.open) return;
    d.showModal();
    // The dialog is in the top layer, so the input can take focus now. Selecting a kept query right
    // away (not a frame later) means keys typed straight after ⌘K replace it instead of being overwritten.
    if (input.current?.value) input.current.select();
    else input.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        open();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Debounced fetch; a stale response never overwrites a newer query.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const id = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { hits: Hit[] };
        setResult({ term, hits: data.hits });
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setResult({ term, hits: null });
      }
    }, 140);
    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [q]);

  const icons: Record<string, React.ReactNode> = {
    '/': <Home size={16} />,
    '/questions': <HelpCircle size={16} />,
    '/course': <GraduationCap size={16} />,
    '/library': <Library size={16} />,
    '/about': <Info size={16} />,
    '/talk': <MessageCircle size={16} />,
    '/account': <Settings size={16} />,
    '/you': <User size={16} />,
    '/study': <BookOpenText size={16} />,
    '/practices': <Sprout size={16} />,
    '/study/words': <Languages size={16} />,
    '/study/notebook': <NotebookPen size={16} />,
    '/facilitate': <Users size={16} />,
    '/course/pathway/offer': <DoorOpen size={16} />,
    '/follow': <Sunrise size={16} />,
  };
  const iconFor = (href: string) => icons[href.split(/[?#]/)[0]] ?? icons[`/${href.split('/')[1]}`];
  const needle = term.toLowerCase();
  const shownHits = shown?.hits ?? null;
  const items: Item[] = shownHits
    ? shownHits.map((h) => ({ href: h.href, title: h.title, section: h.section, snippet: h.snippet, icon: iconFor(h.href), locked: h.locked }))
    : failed
      ? []
      : links
          .filter((l) => !needle || l.label.toLowerCase().includes(needle) || (l.keywords ?? '').toLowerCase().includes(needle))
          .map((l) => ({ href: l.href, title: l.label, section: c('page'), icon: iconFor(l.href), locked: !canOpen(l.href, signedIn) }));
  const showAll = q.trim().length >= 2;
  const count = items.length + (showAll ? 1 : 0);

  // While pending, the list holds the height it last had, so the dialog never shrinks mid-typing.
  useEffect(() => {
    if (!pending && list.current) setFloor(list.current.offsetHeight);
  }, [pending, shown, failed, items.length]);

  // Arrowing down a long list keeps the highlighted row in view.
  useEffect(() => {
    document.getElementById(`palette-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const go = (href: string) => {
    dialog.current?.close();
    setQ('');
    router.push(lhref(lang, href));
  };
  // Enter on rows from an older query would open the wrong thing: send it to the full search instead.
  const choose = (i: number) => (i < items.length && !stale ? go(items[i].href) : go(`/search?q=${encodeURIComponent(q.trim())}`));

  return (
    <>
      {/* Under 1280px: a round search button. Phones and tablets have the slim top bar; from 1024px
          the header also carries the name and the whole nav, and in Spanish, signed out, there is no
          room for the ⌘K pill too (it pushed "Crear cuenta gratis" past the bar, 2026-12-23). */}
      <button type="button" onClick={open} className="icon-btn !h-11 !w-11 lg:!h-9 lg:!w-9 xl:!hidden" aria-label={c('search')}>
        <Search size={18} />
      </button>
      <button
        type="button"
        onClick={open}
        aria-label={c('search')}
        className="hit sans hidden h-9 items-center gap-2 rounded-full border border-[var(--rule)] bg-[var(--glass-inner)] pl-3 pr-1.5 text-small text-[var(--faint)] transition-colors hover:border-[var(--rule-strong)] hover:text-[var(--ink)] xl:inline-flex"
      >
        <Search size={15} aria-hidden="true" />
        <kbd>⌘K</kbd>
      </button>

      <dialog
        ref={dialog}
        aria-label={c('search')}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="glass-strong m-0 mx-auto mt-[12vh] w-[min(640px,calc(100vw-24px))] max-w-none overflow-hidden rounded-surface p-0"
      >
        <div className="flex items-center gap-3 border-b border-[var(--rule)] px-5">
          {pending ? <Loader2 size={18} aria-hidden="true" className="shrink-0 animate-spin text-[var(--accent)] motion-reduce:animate-none" /> : <Search size={18} aria-hidden="true" className="shrink-0 text-[var(--faint)]" />}
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => (a + 1) % Math.max(count, 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => (a - 1 + count) % Math.max(count, 1)); }
              if (e.key === 'Enter' && count > 0) { e.preventDefault(); choose(active); }
            }}
            placeholder={c('placeholder')}
            aria-label={c('search')}
            aria-controls="palette-list"
            aria-activedescendant={count ? `palette-${active}` : undefined}
            role="combobox"
            aria-expanded="true"
            aria-busy={pending || undefined}
            className="sans h-14 w-full bg-transparent text-ui text-[var(--ink)] outline-none placeholder:text-[var(--faint)]"
          />
          <kbd className="shrink-0">esc</kbd>
        </div>

        <div
          ref={list}
          data-palette-list=""
          style={pending && floor ? { minHeight: floor } : undefined}
          className="max-h-[min(60vh,460px)] overflow-y-auto p-2"
        >
          {failed ? (
            <p className="sans flex items-center gap-2 px-3 py-3 text-ui text-[var(--ink-soft)]" role="alert"><WifiOff size={15} aria-hidden="true" /> {c('failed')}</p>
          ) : (
            // One line, the same height whether it names the list or says it is searching.
            <p className="kicker px-3 pb-1 pt-2" role="status">{pending && slow ? `${c('searching')}…` : shownHits ? c('results') : c('jump')}</p>
          )}
          {hits && hits.length === 0 && <p className="sans px-3 py-3 text-ui text-[var(--ink-soft)]">{c('none')}</p>}
          <ul id="palette-list" role="listbox" className={`m-0 list-none p-0 transition-opacity duration-150 motion-reduce:transition-none ${stale ? 'opacity-60' : ''}`}>
            {items.map((it, i) => (
              <li
                key={it.href}
                id={`palette-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(i)}
                className={`sans flex cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 ${i === active ? 'bg-[var(--accent-soft)]' : ''}`}
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-control border border-[var(--rule)] ${i === active ? 'text-[var(--accent)]' : 'text-[var(--faint)]'}`}>
                  {it.icon ?? <BookOpen size={15} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-ui font-medium text-[var(--ink)]">{it.title}</span>
                  <span className="flex items-center gap-1.5 truncate text-micro text-[var(--ink-soft)]">
                    {it.section}
                    {it.locked && <><span aria-hidden="true">·</span><LockKeyhole size={11} aria-hidden="true" /> {c('free')}</>}
                  </span>
                  {it.snippet && <span className="palette-snippet mt-0.5 block truncate text-micro text-[var(--ink-soft)]"><Snippet text={it.snippet} term={term} /></span>}
                </span>
                {i === active && <CornerDownLeft size={15} className="text-[var(--accent)]" />}
              </li>
            ))}
            {showAll && (
              <li
                id={`palette-${items.length}`}
                role="option"
                aria-selected={active === items.length}
                onMouseMove={() => setActive(items.length)}
                onClick={() => choose(items.length)}
                className={`sans mt-1 flex cursor-pointer items-center gap-3 rounded-control px-3 py-2.5 text-small text-[var(--accent)] ${active === items.length ? 'bg-[var(--accent-soft)]' : ''}`}
              >
                <ArrowRight size={15} /> {c('all')} “{q.trim()}”
              </li>
            )}
          </ul>
        </div>
        <div className="sans flex gap-4 border-t border-[var(--rule)] px-5 py-2.5 text-micro text-[var(--faint)]">
          <span><kbd>↵</kbd> {c('open')}</span>
          <span><kbd>↑</kbd> <kbd>↓</kbd> {c('move')}</span>
        </div>
      </dialog>
    </>
  );
}
