import { UserRoundSearch } from 'lucide-react';
import { pick, type Lang } from '@/lib/i18n';
import { getRegister, REGISTER_COPY as C, reviewMonth } from '@/lib/reviews';

/**
 * The public register on /about/reviewers: the kinds of review a page can carry, what each one
 * covers, and the people who do them. Empty until someone is actually named (content/reviewers.json).
 */
export function ReviewerRegister({ lang }: { lang: Lang }) {
  const { roles, people } = getRegister();
  return (
    <div lang={lang} className="mt-12 space-y-12">
      <section aria-labelledby="register-roles">
        <h2 id="register-roles" className="margin-kicker">{pick(C.rolesHeading, lang)}</h2>
        <ul className="register-roles">
          {roles.map((r) => (
            <li key={r.id} id={`role-${r.id}`}>
              <h3>{pick(r.title, lang)}</h3>
              <dl>
                <div><dt>{pick(C.whoLabel, lang)}</dt><dd>{pick(r.who, lang)}</dd></div>
                <div><dt>{pick(C.coversLabel, lang)}</dt><dd>{pick(r.covers, lang)}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="register-people">
        <h2 id="register-people" className="margin-kicker">{pick(C.peopleHeading, lang)}</h2>
        {people.length === 0 ? (
          <p className="register-empty m-0">
            <UserRoundSearch size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--faint)]" />
            <span>{pick(C.peopleEmpty, lang)}</span>
          </p>
        ) : (
          <ul className="register-roles">
            {people.map((p) => (
              <li key={p.id} id={`reviewer-${p.id}`}>
                <h3>{p.name}</h3>
                <dl>
                  {p.credentials && <div><dd>{pick(p.credentials as Record<Lang, string>, lang)}</dd></div>}
                  <div><dd>{p.roles.map((id) => roles.find((r) => r.id === id)).filter((r) => r !== undefined).map((r) => pick(r.title, lang)).join(' · ')}</dd></div>
                  {p.since && <div><dt>{pick(C.since, lang)}</dt><dd>{reviewMonth(p.since, lang)}</dd></div>}
                </dl>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
