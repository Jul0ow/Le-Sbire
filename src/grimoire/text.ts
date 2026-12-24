/** Volume relatif avec un vrai signe moins : +10, −10, 0. */
export const signed = (v: number) => (v > 0 ? `+${v}` : v < 0 ? `−${Math.abs(v)}` : '0');

export const songs = (n: number) => `${n} ${n > 1 ? 'morceaux' : 'morceau'}`;

/** Première lettre (celle de la lettrine) et suite du nom, sans couper un caractère accentué. */
export function splitName(name: string): [string, string] {
  const [first = '', ...rest] = Array.from(name.normalize('NFC'));
  return [first, rest.join('')];
}
