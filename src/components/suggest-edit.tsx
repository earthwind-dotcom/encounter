import Link from 'next/link';
import { PencilLine } from 'lucide-react';
import { getCurrentUser } from '@/lib/session';
import { pick, type Lang } from '@/lib/i18n';
import { SUGGEST } from '@/lib/suggest-copy';
import { suggestionKind } from '@/lib/suggestions';
import { SuggestEditForm } from './suggest-edit-form';
import { lhref } from '@/lib/lang-url';

/**
 * "Suggest an edit" under a content page's review line (F243). Signed-in members get a small form
 * behind a disclosure; visitors get one line inviting them to sign in. Renders nothing on a page
 * that isn't a content page, so a wrong `page` can't put it anywhere else.
 */
export async function SuggestEdit({ page, lang, className = '' }: { page: string; lang: Lang; className?: string }) {
  if (!suggestionKind(page)) return null;
  const user = await getCurrentUser();
  return (
    <aside className={`suggest-edit no-print ${className}`} aria-label={pick(SUGGEST.open, lang)} data-suggest-edit={user ? 'form' : 'signin'}>
      <span className="suggest-edit-icon" aria-hidden="true"><PencilLine size={16} /></span>
      <div className="min-w-0">
        {user ? (
          <SuggestEditForm page={page} lang={lang} />
        ) : (
          <p className="m-0">
            {pick(SUGGEST.signedOut, lang)}{' '}
            <Link href={lhref(lang, `/signin?next=${encodeURIComponent(page)}`)} className="suggest-edit-link">{pick(SUGGEST.signIn, lang)}</Link>
          </p>
        )}
      </div>
    </aside>
  );
}
