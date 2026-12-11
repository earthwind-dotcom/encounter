import { pick, type Lang } from '@/lib/i18n';
import type { CatalogLabels } from './catalog-filter';

/** Interface words shared by the three index pages. Each page names its own things ("questions", "entries"). */
export const IX = {
  themes: { en: 'Themes', es: 'Temas', pt: 'Temas' },
  all: { en: 'All', es: 'Todo', pt: 'Tudo' },
  clearSearch: { en: 'Clear the search', es: 'Borrar la búsqueda', pt: 'Limpar a busca' },
  searching: { en: 'Searching…', es: 'Buscando…', pt: 'Buscando…' },
  emptyTitle: { en: 'Nothing here matches these filters.', es: 'Nada aquí coincide con estos filtros.', pt: 'Nada aqui corresponde a estes filtros.' },
  emptySearchTitle: { en: 'Nothing here matches “{q}”.', es: 'Nada aquí coincide con «{q}».', pt: 'Nada aqui corresponde a “{q}”.' },
  emptyBody: {
    en: 'Try a shorter word, another theme, or search all of Encounter.',
    es: 'Prueba una palabra más corta, otro tema, o busca en todo Encounter.',
    pt: 'Tente uma palavra mais curta, outro tema, ou busque em todo o Encounter.',
  },
  clearAll: { en: 'Clear filters', es: 'Quitar filtros', pt: 'Limpar filtros' },
  searchEverywhere: { en: 'Search everything', es: 'Buscar en todo', pt: 'Buscar em tudo' },
  searchFailed: { en: 'Search isn’t answering right now. The list below is complete.', es: 'La búsqueda no responde ahora. La lista de abajo está completa.', pt: 'A busca não está respondendo agora. A lista abaixo está completa.' },
  showing: { en: 'Showing {n} of {total}', es: 'Mostrando {n} de {total}', pt: 'Mostrando {n} de {total}' },
  forSession: { en: 'For Session {n}', es: 'Para la sesión {n}', pt: 'Para a sessão {n}' },
  session: { en: 'Session', es: 'Sesión', pt: 'Sessão' },
  minRead: { en: 'min read', es: 'min de lectura', pt: 'min de leitura' },
  read: { en: 'Read', es: 'Leída', pt: 'Lida' },
  notYet: { en: 'Not read yet', es: 'Sin leer', pt: 'Ainda não lida' },
  ofRead: { en: '{n} of {total} read', es: '{n} de {total} leídas', pt: '{n} de {total} lidas' },
} as const;

export function catalogLabels(lang: Lang, o: { where: Record<Lang, string>; placeholder: Record<Lang, string>; noun: Record<Lang, string> }): CatalogLabels {
  const noun = pick(o.noun, lang);
  return {
    search: `${pick({ en: 'Search within', es: 'Buscar en', pt: 'Buscar em' }, lang)} ${pick(o.where, lang)}`,
    placeholder: pick(o.placeholder, lang),
    clearSearch: pick(IX.clearSearch, lang),
    themes: pick(IX.themes, lang),
    all: pick(IX.all, lang),
    showing: `${pick(IX.showing, lang)} ${noun}`,
    showingAll: `{total} ${noun}`,
    searching: pick(IX.searching, lang),
    emptyTitle: pick(IX.emptyTitle, lang),
    emptySearchTitle: pick(IX.emptySearchTitle, lang),
    emptyBody: pick(IX.emptyBody, lang),
    clearAll: pick(IX.clearAll, lang),
    searchEverywhere: pick(IX.searchEverywhere, lang),
    searchFailed: pick(IX.searchFailed, lang),
  };
}
