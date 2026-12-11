import { ScrollText } from 'lucide-react';
import { PassageReader } from '@/components/lms/passage-reader';
import { getPassage, parseRefs, refLabel } from '@/lib/bible';
import { passageNote, pick, type Lang } from '@/lib/i18n';
import { localizeLinks } from '@/lib/lang-url';

const L = {
  kicker: { en: 'Behind this', es: 'Lo que hay detrás', pt: 'O que está por trás' },
  where: { en: 'The Old Testament', es: 'El Antiguo Testamento', pt: 'O Antigo Testamento' },
  read: { en: 'Read them here', es: 'Léelos aquí', pt: 'Leia aqui' },
  readAll: { en: 'Read all', es: 'Leer todo', pt: 'Ler tudo' },
  fold: { en: 'Fold', es: 'Mostrar menos', pt: 'Recolher' },
};

/**
 * A "Behind this" box in a session: why an Old Testament text matters at this point, in a short
 * paragraph, with the texts themselves readable in place (critic panel F16). The paragraph is
 * rendered Markdown from the session file; the references are read with the same passage reader
 * as the session's own text.
 */
export function BehindThis({ id, title, refs, html, lang, textLang, translated }: { id?: string; title: string; refs: string; html: string; lang: Lang; textLang: Lang; translated: boolean }) {
  const passages = parseRefs(refs)
    .map((r) => ({ label: refLabel(r, lang), verses: getPassage(r) }))
    .filter((p) => p.verses.length);
  return (
    <aside id={id} className="behind-box" aria-label={`${pick(L.kicker, textLang)}: ${title}`}>
      <p className="kicker kicker-accent flex flex-wrap items-center gap-x-2 gap-y-1">
        <ScrollText size={14} aria-hidden="true" /> {pick(L.kicker, textLang)}
        <span aria-hidden="true" className="text-[var(--rule-strong)]">/</span>
        <span className="text-[var(--faint)]">{pick(L.where, textLang)}</span>
      </p>
      <h3 className="behind-title" lang={textLang}>{title}</h3>
      <div className="behind-body" lang={textLang} dangerouslySetInnerHTML={{ __html: localizeLinks(lang, html) }} />
      <PassageReader
        inset
        headingLevel={4}
        passages={passages}
        labels={{
          title: pick(L.read, lang),
          translation: 'World English Bible',
          readAll: pick(L.readAll, lang),
          fold: pick(L.fold, lang),
          note: passageNote(lang, translated),
        }}
      />
    </aside>
  );
}
