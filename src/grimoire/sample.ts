import type { DeviceKind } from './DeviceRow';
import { pictureOf } from './gravures';
import type { GameState } from './game';
import type { GameAmbiance } from './GameView';

/** Données d'exemple des maquettes, en attendant le branchement sur la vraie bibliothèque. */
export type SampleAmbiance = Omit<GameAmbiance, 'volume'> & { count: number };

export const BOARD: SampleAmbiance[] = [
  { id: 'combat', name: 'Combat', motif: 'combat', count: 18, ...pictureOf('combat') },
  { id: 'foret', name: 'Forêt', motif: 'foret', count: 14, ...pictureOf('foret') },
  { id: 'grotte', name: 'Grotte', motif: 'grotte', count: 9, ...pictureOf('grotte') },
  { id: 'mer', name: 'Mer', motif: 'mer', count: 11, ...pictureOf('mer') },
  { id: 'ville', name: 'Ville', motif: 'ville', count: 16, ...pictureOf('ville') },
  { id: 'taverne', name: 'Taverne', motif: 'taverne', count: 22, ...pictureOf('taverne') },
  { id: 'chateau', name: 'Château', motif: 'chateau', count: 12, ...pictureOf('chateau') },
  { id: 'rituel', name: 'Rituel', motif: 'rituel', count: 7, ...pictureOf('rituel') },
];

export const OFF_BOARD: SampleAmbiance[] = [
  { id: 'cimetiere', name: 'Cimetière', motif: 'autre', field: 'chateau', count: 8 },
  { id: 'desert', name: 'Désert', motif: 'autre', field: 'taverne', count: 10 },
  { id: 'marais', name: 'Marais', motif: 'autre', field: 'foret', count: 9 },
  { id: 'marche', name: 'Marché', motif: 'autre', field: 'ville', count: 13 },
  { id: 'montagne', name: 'Montagne', motif: 'autre', field: 'mer', count: 11 },
  { id: 'poursuite', name: 'Poursuite', motif: 'autre', field: 'combat', count: 15 },
  { id: 'temple', name: 'Temple', motif: 'autre', field: 'rituel', count: 6 },
];

export const DEVICES: { id: string; name: string; kind: DeviceKind }[] = [
  { id: 'Salon', name: 'Salon', kind: 'salon' },
  { id: 'Téléphone', name: 'Téléphone', kind: 'phone' },
  { id: 'Ordinateur', name: 'Ordinateur', kind: 'computer' },
];

export const SESSION = 'Séance 12 — Le col des Brumes';

export const START: GameState = {
  current: { id: 'foret', origin: 'board' },
  target: null,
  fadeId: 0,
  playing: true,
  device: 'Salon',
  volume: 60,
  relative: { combat: 10 },
  track: 0,
};

export function sampleTrack(ambiance: SampleAmbiance, track: number) {
  const n = (track % ambiance.count) + 1;
  return ambiance.id === 'foret' && n === 1
    ? { title: 'Whispering Pines', artist: 'Adrian von Ziegler' }
    : { title: `Morceau ${n} de « ${ambiance.name} »`, artist: 'artiste' };
}
