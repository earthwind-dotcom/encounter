import { ChevronDown, Languages } from 'lucide-react';
import { t, type Lang } from '@/lib/i18n';

/**
 * "This piece isn't translated yet; the text below is in English", for a lesson read in Spanish or
 * Portuguese before its text is. Two shapes of the same note:
 *
 * - `chip` (phones, in the line under the title): a one-line "In English" chip that opens to the
 *   full sentence, so the note no longer pushes the scripture below the first screen;
 * - `full` (from `sm` up, under the header): the dashed notice as before.
 *
 * Never shown in English (the copy is empty there).
 */
export function UntranslatedNote({ lang, variant }: { lang: Lang; variant: 'chip' | 'full' }) {
  if (lang === 'en') return null;
  if (variant === 'full') {
    return (
      <p className="article mt-4 hidden sm:block" data-untranslated="full">
        <span className="xlate block">{t('notTranslated', lang)}</span>
      </p>
    );
  }
  return (
    <details className="xlate-chip group sm:hidden" data-untranslated="chip">
      <summary>
        <Languages size={13} aria-hidden="true" />
        {t('inEnglish', lang)}
        <ChevronDown size={13} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
      </summary>
      <p>{t('notTranslated', lang)}</p>
    </details>
  );
}
