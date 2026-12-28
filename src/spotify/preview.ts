/** Où commence l'écoute d'un morceau : passé l'introduction, qui dit rarement à quoi il ressemble. */
export const startPosition = (durationMs: number) => Math.floor(durationMs * 0.3);
