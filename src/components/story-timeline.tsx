import { pick, type Lang } from '@/lib/i18n';

type T = Record<Lang, string>;

const L: Record<'kicker' | 'title' | 'here' | 'note', T> = {
  kicker: { en: 'The story he walked into', es: 'La historia en la que entró', pt: 'A história em que ele entrou' },
  title: {
    en: 'What his first hearers already knew: the whole story, in six acts',
    es: 'Lo que sus primeros oyentes ya sabían: toda la historia, en seis actos',
    pt: 'O que seus primeiros ouvintes já sabiam: a história inteira, em seis atos',
  },
  here: { en: 'This course', es: 'Este curso', pt: 'Este curso' },
  note: {
    en: 'One common way of telling the Bible’s story, told the way the Bible tells it. Craig Bartholomew and Michael Goheen use these six acts in The Drama of Scripture; others divide it differently. Jesus’ first hearers lived at the end of act three, waiting.',
    es: 'Una manera común de contar la historia de la Biblia, tal como la Biblia la cuenta. Craig Bartholomew y Michael Goheen usan estos seis actos en The Drama of Scripture; otros la dividen de otra forma. Los primeros oyentes de Jesús vivían al final del acto tres, esperando.',
    pt: 'Uma forma comum de contar a história da Bíblia, do jeito que a Bíblia a conta. Craig Bartholomew e Michael Goheen usam estes seis atos em The Drama of Scripture; outros a dividem de outro modo. Os primeiros ouvintes de Jesus viviam no fim do ato três, esperando.',
  },
};

const BOOK = 'The Drama of Scripture';
const ACT: T = { en: 'Act', es: 'Acto', pt: 'Ato' };

/** The six acts. Each names one text where the act begins, so a reader can go and look. */
const ACTS: { name: T; line: T; ref: T; here?: true }[] = [
  {
    name: { en: 'Creation', es: 'Creación', pt: 'Criação' },
    line: {
      en: 'God makes a good world and gives people, made in his image, a share in caring for it.',
      es: 'Dios hace un mundo bueno y les da a las personas, hechas a su imagen, una parte en cuidarlo.',
      pt: 'Deus faz um mundo bom e dá às pessoas, feitas à sua imagem, uma parte no cuidado dele.',
    },
    ref: { en: 'Genesis 1:26–28', es: 'Génesis 1:26–28', pt: 'Gênesis 1:26–28' },
  },
  {
    name: { en: 'Rupture', es: 'Ruptura', pt: 'Ruptura' },
    line: {
      en: 'People turn from God, and trust breaks: with God, with each other, with the earth.',
      es: 'La gente le da la espalda a Dios y la confianza se rompe: con Dios, entre ellos, con la tierra.',
      pt: 'As pessoas dão as costas a Deus, e a confiança se quebra: com Deus, entre elas, com a terra.',
    },
    ref: { en: 'Genesis 3', es: 'Génesis 3', pt: 'Gênesis 3' },
  },
  {
    name: { en: 'Israel', es: 'Israel', pt: 'Israel' },
    line: {
      en: 'One family, Abraham’s, is called to bless every nation. Rescue from Egypt, kings, prophets, exile, and a long wait for God to reign again.',
      es: 'Una familia, la de Abraham, recibe el llamado a bendecir a todas las naciones. Rescate de Egipto, reyes, profetas, exilio y una larga espera a que Dios reine otra vez.',
      pt: 'Uma família, a de Abraão, é chamada para abençoar todas as nações. Resgate do Egito, reis, profetas, exílio e uma longa espera para que Deus reine de novo.',
    },
    ref: { en: 'Genesis 12:1–3', es: 'Génesis 12:1–3', pt: 'Gênesis 12:1–3' },
  },
  {
    name: { en: 'Jesus', es: 'Jesús', pt: 'Jesus' },
    line: {
      en: 'A Galilean Jew announces that God’s reign has come near, dies on a Roman cross and, his followers say, is raised.',
      es: 'Un judío de Galilea anuncia que el reinado de Dios ya está cerca, muere en una cruz romana y, según sus seguidores, resucita.',
      pt: 'Um judeu da Galileia anuncia que o reinado de Deus chegou perto, morre numa cruz romana e, dizem seus seguidores, ressuscita.',
    },
    ref: { en: 'Mark 1:14–15', es: 'Marcos 1:14–15', pt: 'Marcos 1:14–15' },
    here: true,
  },
  {
    name: { en: 'Church', es: 'Iglesia', pt: 'Igreja' },
    line: {
      en: 'His followers carry the news to every nation, in the power of God’s Spirit.',
      es: 'Sus seguidores llevan la noticia a todas las naciones, con la fuerza del Espíritu de Dios.',
      pt: 'Seus seguidores levam a notícia a todas as nações, com a força do Espírito de Deus.',
    },
    ref: { en: 'Acts 1:8', es: 'Hechos 1:8', pt: 'Atos 1:8' },
  },
  {
    name: { en: 'New creation', es: 'Nueva creación', pt: 'Nova criação' },
    line: {
      en: 'Not an escape to somewhere else: heaven and earth joined, and everything put right.',
      es: 'No un escape a otro lugar: el cielo y la tierra unidos, y todo puesto en orden.',
      pt: 'Não uma fuga para outro lugar: céu e terra unidos, e tudo posto em ordem.',
    },
    ref: { en: 'Revelation 21:1–5', es: 'Apocalipsis 21:1–5', pt: 'Apocalipse 21:1–5' },
  },
];

/**
 * The Bible's story as six acts, text only: a rail down the side on phones, a line across the
 * top on wide screens (critic panel F9). Shown in Session 4, the session about the world Jesus
 * walked into; act four is marked as where the course lives.
 */
export function StoryTimeline({ lang }: { lang: Lang }) {
  return (
    <section className="story" lang={lang} aria-labelledby="story-title">
      <p className="kicker kicker-accent">{pick(L.kicker, lang)}</p>
      <h3 id="story-title" className="story-title">{pick(L.title, lang)}</h3>
      <ol className="story-acts">
        {ACTS.map((a, i) => (
          <li key={a.name.en} className={`story-act${a.here ? ' is-here' : ''}`} aria-current={a.here ? 'step' : undefined}>
            <span className="story-dot" aria-hidden="true" />
            <p className="story-num">
              {pick(ACT, lang)} {i + 1}
              {a.here && <span className="story-here">{pick(L.here, lang)}</span>}
            </p>
            <p className="story-name">{pick(a.name, lang)}</p>
            <p className="story-line">{pick(a.line, lang)}</p>
            <p className="story-ref">{pick(a.ref, lang)}</p>
          </li>
        ))}
      </ol>
      <p className="story-note">
        {pick(L.note, lang)
          .split(BOOK)
          .flatMap((part, i) => (i ? [<cite key={i}>{BOOK}</cite>, part] : [part]))}
      </p>
    </section>
  );
}
