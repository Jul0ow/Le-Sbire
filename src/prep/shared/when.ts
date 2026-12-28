const DAY = 86_400_000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** « à l’instant », « aujourd’hui », « hier », « il y a 6 jours », « le 19 décembre ». */
export function when(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (now.getTime() - d.getTime() < 120_000) return 'à l’instant';
  const days = Math.round((midnight(now) - midnight(d)) / DAY);
  if (days <= 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  if (days < 7) return `il y a ${days} jours`;
  const day = d.getDate() === 1 ? '1er' : String(d.getDate());
  const month = d.toLocaleDateString('fr-FR', { month: 'long' });
  return `le ${day} ${month}${d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`}`;
}
