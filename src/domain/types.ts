import type { MotifId } from '../grimoire/types';

export type Rating = 'perfect' | 'ok' | null;
export type EntryStatus = 'kept' | 'discarded';

export type Ambiance = {
  id: string;
  place: string;
  nuance: string;
  color: string;
  icon: string;
  volumeOffset: number;
  /** Gravure et lettrine. null : pas encore choisi, on propose d'après le lieu. */
  motif?: MotifId | null;
};

export type TrackEntry = {
  ambianceId: string;
  trackUri: string;
  name: string;
  artist: string;
  durationMs: number;
  status: EntryStatus;
  rating: Rating;
  skipCount: number;
};

export type Board = {
  id: string;
  name: string;
  isActive: boolean;
  /** Dates ISO ; absentes tant que la migration 0003 n'est pas passée. */
  createdAt?: string;
  updatedAt?: string;
  playedAt?: string | null;
};

export type Tile = {
  id: string;
  boardId: string;
  position: number;
  ambianceId: string;
  label: string | null;
};

export type QueueState = 'waiting' | 'filed' | 'discarded' | 'skipped';

/** Un morceau envoyé au tri. */
export type QueueItem = {
  uri: string;
  name: string;
  artist: string;
  durationMs: number;
  imageUrl: string | null;
  rank: number;
  state: QueueState;
  /** Fait partie du tri en cours : compté dans « 12 / 48 ». */
  inRun: boolean;
  /** Nombre de fois où il a été passé. */
  skips: number;
  handledAt: string | null;
};

/** Ambiance épinglée dans Trier ; `slot` (1 à 9) donne la touche. */
export type Pin = { slot: number; ambianceId: string };

/** Écart avec la liste de recommandations fournie : retirée (`hidden`) ou ajoutée. */
export type RecoEdit = {
  kind: 'playlist' | 'artist';
  id: string;
  name: string;
  owner: string | null;
  place: string | null;
  hidden: boolean;
};
