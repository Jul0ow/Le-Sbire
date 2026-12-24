import type { ImageSource } from 'expo-image';

import type { DeviceKind } from './DeviceRow';
import type { GameState } from './game';
import type { FieldId, MotifId } from './types';

/** Données d'exemple des maquettes, en attendant le branchement sur la vraie bibliothèque. */
export type SampleAmbiance = {
  id: string;
  name: string;
  motif: MotifId;
  field?: FieldId;
  count: number;
  image?: ImageSource | number;
  imagePosition?: `${number}%`;
  wideImagePosition?: `${number}%`;
};

export const BOARD: SampleAmbiance[] = [
  { id: 'combat', name: 'Combat', motif: 'combat', count: 18, image: require('../../assets/grimoire/gravures/combat.jpg') },
  { id: 'foret', name: 'Forêt', motif: 'foret', count: 14, image: require('../../assets/grimoire/gravures/foret.jpg') },
  { id: 'grotte', name: 'Grotte', motif: 'grotte', count: 9, image: require('../../assets/grimoire/gravures/grotte.jpg') },
  { id: 'mer', name: 'Mer', motif: 'mer', count: 11, image: require('../../assets/grimoire/gravures/mer.jpg') },
  { id: 'ville', name: 'Ville', motif: 'ville', count: 16, image: require('../../assets/grimoire/gravures/ville.jpg'), wideImagePosition: '12%' },
  { id: 'taverne', name: 'Taverne', motif: 'taverne', count: 22, image: require('../../assets/grimoire/gravures/taverne.jpg') },
  { id: 'chateau', name: 'Château', motif: 'chateau', count: 12, image: require('../../assets/grimoire/gravures/chateau.jpg'), wideImagePosition: '12%' },
  { id: 'rituel', name: 'Rituel', motif: 'rituel', count: 7, image: require('../../assets/grimoire/gravures/rituel.jpg') },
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

export const DEVICES: { name: string; kind: DeviceKind }[] = [
  { name: 'Salon', kind: 'salon' },
  { name: 'Téléphone', kind: 'phone' },
  { name: 'Ordinateur', kind: 'computer' },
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
