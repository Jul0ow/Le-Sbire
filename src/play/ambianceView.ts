import type { Ambiance } from '@/domain/types';
import type { GameAmbiance } from '@/grimoire/GameView';
import { motifOf, pictureOf } from '@/grimoire/gravures';

/** Ce que montre une tuile, en jeu comme dans l'aperçu. Un libellé dit déjà tout : pas de nuance en plus. */
export function ambianceView(a: Ambiance, count?: number, label?: string | null): GameAmbiance {
  const motif = motifOf(a);
  return {
    id: a.id,
    name: label || a.place,
    nuance: label ? undefined : a.nuance || undefined,
    motif,
    ...pictureOf(motif),
    count,
    volume: a.volumeOffset,
  };
}
