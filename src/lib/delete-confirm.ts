import type { Lang } from './i18n';

/**
 * Account deletion asks the person to type a word first. The word is shown in their language;
 * any of the three is accepted (and DELETE always), ignoring case and spaces around it, so a
 * reader switching languages mid-way isn't refused.
 */
export const DELETE_WORD: Record<Lang, string> = { en: 'DELETE', es: 'BORRAR', pt: 'EXCLUIR' };

export function isDeleteConfirmation(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const v = value.trim().toUpperCase();
  return Object.values(DELETE_WORD).includes(v);
}
