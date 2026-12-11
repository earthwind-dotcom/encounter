import type { Lang } from './i18n';

/**
 * "Leave quickly" (critic panel F130). People leaving a controlling church or home often share a
 * phone or laptop with someone who checks it. On the most exposed pages (Talk, the church-hurt
 * Hard Question, the lament practice, the study notebook) a small fixed button, or Escape pressed
 * twice, swaps this page for a neutral weather page with `location.replace`, so the back button
 * doesn't bring it straight back. It can't erase browser history, and the page says so plainly.
 *
 * Pure, with no server or browser imports, so the component and the tests share it.
 */

/** Somewhere ordinary to land. Opens in any country and says nothing about where you were. */
export const LEAVE_URL = 'https://weather.com/';

/** Where the button appears, by route. */
export const LEAVE_QUICKLY = {
  questions: new Set(['church-hurt-me']),
  practices: new Set(['lament']),
  paths: new Set(['/talk', '/study/notebook']),
} as const;

export const showsLeaveQuickly = (path: string): boolean => {
  const p = path.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (LEAVE_QUICKLY.paths.has(p)) return true;
  const m = p.match(/^\/(questions|practices)\/([^/]+)$/);
  return !!m && LEAVE_QUICKLY[m[1] as 'questions' | 'practices'].has(m[2]);
};

/** Two Escape presses this close together leave the page. */
export const DOUBLE_ESC_MS = 800;

/**
 * Feed it each Escape press (its time in ms); it answers true on the second press inside the
 * window. A held key (auto-repeat) and an Escape something else already handled (a menu closing)
 * don't count, so closing a menu never sends anyone away by itself.
 */
export function doubleEscape(windowMs = DOUBLE_ESC_MS) {
  let last = -Infinity;
  return (at: number, opts: { repeat?: boolean; handled?: boolean } = {}): boolean => {
    if (opts.repeat || opts.handled) {
      last = -Infinity;
      return false;
    }
    if (at - last <= windowMs) {
      last = -Infinity;
      return true;
    }
    last = at;
    return false;
  };
}

type L = Record<Lang, string>;
export const LEAVE_COPY = {
  button: { en: 'Leave quickly', es: 'Salir rápido', pt: 'Sair rápido' } satisfies L,
  hint: {
    en: 'Opens a weather page in place of this one. You can also press Esc twice.',
    es: 'Abre una página del clima en lugar de esta. También puedes presionar Esc dos veces.',
    pt: 'Abre uma página de previsão do tempo no lugar desta. Você também pode apertar Esc duas vezes.',
  } satisfies L,
  noteTitle: { en: 'If someone might check this device', es: 'Si alguien podría revisar este dispositivo', pt: 'Se alguém pode olhar este aparelho' } satisfies L,
  note: {
    en: 'The Leave quickly button, or pressing Esc twice, swaps this page for a weather page, and the back button won’t bring this page back. It can’t erase your browser history, so this site may still show up there. A private or incognito window keeps no history, and you can delete a visit from your history afterwards.',
    es: 'El botón Salir rápido, o presionar Esc dos veces, cambia esta página por una del clima, y el botón de regresar no la trae de vuelta. No puede borrar tu historial del navegador, así que este sitio todavía puede aparecer ahí. Una ventana privada o de incógnito no guarda historial, y después puedes borrar la visita de tu historial.',
    pt: 'O botão Sair rápido, ou apertar Esc duas vezes, troca esta página por uma de previsão do tempo, e o botão de voltar não a traz de volta. Ele não apaga o histórico do navegador, então este site ainda pode aparecer lá. Uma janela privada ou anônima não guarda histórico, e depois você pode apagar a visita do seu histórico.',
  } satisfies L,
};
