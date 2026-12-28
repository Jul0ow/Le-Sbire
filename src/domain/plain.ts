/** Texte sans accents ni majuscules, pour comparer ou chercher. Même règle que `plain()` en base. */
export const plain = (s: string) =>
  s
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
