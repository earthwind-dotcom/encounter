import 'server-only';
import { directivesAsText } from './lesson-blocks';
import { getLibrary, getQuestions, getSessions, labelsAsText, LIBRARY_SECTIONS, type LibraryKey } from './content';
import { GROUP_VERSION } from './access';
import { pathwayHref, PUBLIC_PATHWAY_SLUG } from './routes';
import { getLessons } from './study';
import { getPractices } from './practices';
import { getFamilies } from './word-families';
import { pick, type Lang } from './i18n';
import { smartQuotes } from './typography';

/**
 * Plain in-memory search over everything published. The corpus is small (a few hundred
 * thousand words), so a scan per query is fast and needs no index service.
 * Matching ignores case and accents, as Marginalia's did ("jesus" finds "Jesús").
 */
export interface Hit {
  href: string;
  section: string;
  title: string;
  snippet: string;
  score: number;
}

export const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const strip = (md: string) =>
  md
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_`>#\[\]]/g, '')
    .replace(/\(\/[^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();

interface Doc {
  href: string;
  section: string;
  title: string;
  text: string;
  weight: number;
}

/**
 * The study tools, so "greek", "strong's" or "notebook" finds them, not only lessons that mention
 * the words. The keywords are searched but never shown.
 */
export const TOOLS = [
  {
    href: '/study/words',
    title: { en: 'Word study', es: 'Estudio de palabras', pt: 'Estudo de palavras' },
    section: { en: 'Tool · Hebrew and Greek', es: 'Herramienta · hebreo y griego', pt: 'Ferramenta · hebraico e grego' },
    keywords: 'word study greek hebrew strongs strong\'s lexicon original language interlinear griego hebreo léxico grego hebraico',
  },
  {
    href: '/study/notebook',
    title: { en: 'Your notebook', es: 'Tu cuaderno', pt: 'Seu caderno' },
    section: { en: 'Tool · your study and notes', es: 'Herramienta · tu estudio y tus notas', pt: 'Ferramenta · seu estudo e suas notas' },
    keywords: 'notebook notes journal cuaderno notas diario caderno anotações',
  },
] as const;

function corpus(lang: Lang): Doc[] {
  const docs: Doc[] = [];
  for (const t of TOOLS) {
    docs.push({ href: t.href, section: pick(t.section, lang), title: pick(t.title, lang), text: t.keywords, weight: 20 });
  }
  for (const q of getQuestions(lang)) {
    docs.push({ href: `/questions/${q.slug}`, section: pick({ en: 'Hard Questions', es: 'Preguntas difíciles', pt: 'Perguntas difíceis' }, lang), title: q.title, text: strip(labelsAsText(`${q.short} ${q.body} ${q.standing.map((s) => s.claim).join(' ')}`, lang)), weight: 3 });
  }
  for (const s of getSessions(lang)) {
    docs.push({ href: `/course/${s.n}`, section: `${pick({ en: 'Session', es: 'Sesión', pt: 'Sessão' }, lang)} ${s.n}`, title: s.title, text: strip(labelsAsText(`${s.question} ${s.passage} ${directivesAsText(s.participant)}`, s.translated ? lang : 'en')), weight: 2 });
  }
  for (const l of getLessons(lang)) {
    docs.push({ href: `/study/${l.n}`, section: `${pick({ en: 'Reading the Bible Well', es: 'Leer bien la Biblia', pt: 'Ler bem a Bíblia' }, lang)} ${l.pos}`, title: l.title, text: strip(labelsAsText(`${l.question} ${l.step} ${l.body}`, lang)), weight: 2 });
  }
  for (const p of getPractices(lang)) {
    docs.push({ href: `/practices/${p.slug}`, section: pick({ en: 'Practices', es: 'Prácticas', pt: 'Práticas' }, lang), title: p.title, text: strip(labelsAsText(`${p.short} ${p.passage} ${p.body}`, p.lang)), weight: 2 });
  }
  for (const f of getFamilies(lang)) {
    docs.push({ href: `/study/families/${f.slug}`, section: pick({ en: 'Word families', es: 'Familias de palabras', pt: 'Famílias de palavras' }, lang), title: f.title, text: strip(labelsAsText(`${f.short} ${f.body}`, f.lang)), weight: 2 });
  }
  const lib = getLibrary();
  for (const key of Object.keys(LIBRARY_SECTIONS) as LibraryKey[]) {
    for (const a of lib[key].articles) {
      docs.push({ href: `/library/${key}/${a.slug}`, section: LIBRARY_SECTIONS[key].name, title: pick(a.title, lang), text: labelsAsText(`${a.ref} ${a.text}`, lang), weight: 1 });
    }
  }
  for (const a of lib.encounter.articles) {
    // "In plain words" is public; the rest is "How the group version works", with the facilitators.
    const section = a.slug === PUBLIC_PATHWAY_SLUG ? pick({ en: 'In plain words', es: 'En palabras sencillas', pt: 'Em palavras simples' }, lang) : pick(GROUP_VERSION, lang);
    docs.push({ href: pathwayHref(a.slug), section, title: pick(a.title, lang), text: labelsAsText(a.text, lang), weight: 1 });
  }
  return docs;
}

const cache = new Map<Lang, { doc: Doc; ftitle: string; ftext: string }[]>();

/** The index pages that offer "search within": a scoped search keeps only hits under one of these. */
export const SEARCH_SCOPES = ['/questions/', '/library/', '/practices/'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];
export const isSearchScope = (v: unknown): v is SearchScope => (SEARCH_SCOPES as readonly unknown[]).includes(v);

export function search(query: string, lang: Lang, limit = 30, scope?: SearchScope): Hit[] {
  const terms = fold(query).split(/\s+/).filter((t) => t.length > 1).slice(0, 8);
  if (terms.length === 0) return [];
  let docs = cache.get(lang);
  if (!docs) {
    // A tool's keywords are what people call it, so they count as its title: "greek" should
    // find the word-study tool before a Hard Question that happens to say Greek in its title.
    docs = corpus(lang).map((doc) => {
      const tool = TOOLS.some((t) => t.href === doc.href);
      return { doc, ftitle: fold(tool ? `${doc.title} ${doc.text}` : doc.title), ftext: fold(doc.text) };
    });
    cache.set(lang, docs);
  }
  const hits: Hit[] = [];
  for (const { doc, ftitle, ftext } of docs) {
    if (scope && !doc.href.startsWith(scope)) continue;
    let score = 0;
    let all = true;
    for (const t of terms) {
      const inTitle = ftitle.includes(t);
      const count = ftext.split(t).length - 1;
      if (!inTitle && count === 0) {
        all = false;
        break;
      }
      score += (inTitle ? 10 : 0) + Math.min(count, 5);
    }
    if (!all) continue;
    const tool = TOOLS.some((t) => t.href === doc.href);
    hits.push({ href: doc.href, section: doc.section, title: doc.title, snippet: tool ? '' : smartQuotes(snippet(doc.text, terms[0])), score: score * doc.weight });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

/** About 30 words around the first match. Folding keeps character positions for these scripts. */
function snippet(text: string, term: string): string {
  const i = fold(text).indexOf(term);
  if (i < 0) return text.slice(0, 180) + (text.length > 180 ? '…' : '');
  const start = Math.max(0, text.lastIndexOf(' ', Math.max(0, i - 90)));
  const end = Math.min(text.length, i + 120);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}
