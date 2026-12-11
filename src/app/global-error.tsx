'use client';

import './globals.css';
import { ErrorPanel } from '@/components/app-states/app-states';

// Applies the saved theme and language before paint; this screen replaces the root layout.
const boot = `try{var t=localStorage.getItem('enc-theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;var m=document.cookie.match(/(?:^|; )enc_lang=(en|es|pt)/),l=m?m[1]:(navigator.language||'').slice(0,2);if(/^(en|es|pt)$/.test(l)){document.documentElement.lang={en:'en',es:'es-MX',pt:'pt-BR'}[l];document.documentElement.dataset.elang=l}}catch(e){}`;

/** The root layout itself failed: a standalone page with the same tone and the same two ways out. */
export default function GlobalError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: boot }} />
        <title>Encounter</title>
        <div className="dawn" aria-hidden="true"><i /><i /><i /><i /></div>
        <main id="main">
          <ErrorPanel error={error} retry={unstable_retry} plainLinks />
        </main>
      </body>
    </html>
  );
}
