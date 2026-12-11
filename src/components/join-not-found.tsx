import Link from 'next/link';
import { MessageCircle, UserRound } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { ASK_ABOUT_GROUP } from '@/lib/join';
import { lhref } from '@/lib/lang-url';

/** A join link with a code that matches no open group: a typo, or a group that has finished. */
export function JoinNotFoundPanel({ lang }: { lang: Lang }) {
  return (
    <div className="shell max-w-2xl pt-16">
      <div className="paper rise rounded-surface p-8 text-center sm:p-12">
        <p className="kicker kicker-accent">{pick({ en: 'Group link', es: 'Enlace de grupo', pt: 'Link de grupo' }, lang)}</p>
        <h1 className="mt-3 text-heading font-medium leading-tight">
          {pick({ en: 'That group link didn’t work.', es: 'Ese enlace de grupo no funcionó.', pt: 'Esse link de grupo não funcionou.' }, lang)}
        </h1>
        <p className="mx-auto mt-3 max-w-[48ch] text-[var(--ink-soft)]">
          {pick(
            {
              en: 'The code may have a typo, or the group may have finished. Check the six letters with your leader. You can also type the code on your page once you’re signed in.',
              es: 'Puede que el código tenga un error, o que el grupo ya haya terminado. Revisa las seis letras con quien dirige. También puedes escribir el código en tu página cuando hayas entrado.',
              pt: 'O código pode ter um erro, ou o grupo pode ter terminado. Confira as seis letras com quem conduz. Você também pode digitar o código na sua página depois de entrar.',
            },
            lang,
          )}
        </p>
        <p className="mt-8 flex flex-wrap justify-center gap-3">
          <Link href={lhref(lang, '/account')} className="btn btn-ghost"><UserRound size={15} aria-hidden="true" /> {pick({ en: 'Type a code', es: 'Escribir un código', pt: 'Digitar um código' }, lang)}</Link>
          <Link href={lhref(lang, ASK_ABOUT_GROUP)} className="btn"><MessageCircle size={15} aria-hidden="true" /> {pick({ en: 'Ask us about a group', es: 'Pregúntanos por un grupo', pt: 'Pergunte-nos sobre um grupo' }, lang)}</Link>
        </p>
      </div>
    </div>
  );
}
