import type { Ambiance, Board, Pin, QueueItem, RecoEdit, Tile, TrackEntry } from '../domain/types';

export type AmbiancePatch = Pick<Ambiance, 'id'> & Partial<Pick<Ambiance, 'place' | 'nuance' | 'volumeOffset' | 'motif'>>;
export type NewTile = Omit<Tile, 'id' | 'boardId'>;

export interface LibraryRepo {
  listAmbiances(): Promise<Ambiance[]>;
  saveAmbiance(a: Omit<Ambiance, 'id'> & { id?: string }): Promise<Ambiance>;
  /** Ne touche que les champs donnés : le reste a pu changer sur un autre appareil. */
  patchAmbiance(a: AmbiancePatch): Promise<void>;
  deleteAmbiance(id: string): Promise<void>;
  /** Un morceau en commun garde sa meilleure note ; une tuile en double disparaît. */
  mergeAmbiances(sourceId: string, targetId: string): Promise<void>;
  listEntries(ambianceId: string): Promise<TrackEntry[]>;
  listAllEntries(): Promise<TrackEntry[]>;
  upsertEntry(e: Omit<TrackEntry, 'skipCount'> & { skipCount?: number }): Promise<void>;
  removeEntry(ambianceId: string, trackUri: string): Promise<void>;
  recordSkip(ambianceId: string, trackUri: string): Promise<void>;
  listBoards(): Promise<Board[]>;
  saveBoard(b: { id?: string; name: string }): Promise<Board>;
  deleteBoard(id: string): Promise<void>;
  setActiveBoard(id: string): Promise<void>;
  /** La séance commence sur ce tableau. */
  markPlayed(id: string): Promise<void>;
  getActiveBoard(): Promise<{ board: Board; tiles: Tile[] } | null>;
  listTiles(boardId: string): Promise<Tile[]>;
  listAllTiles(): Promise<Tile[]>;
  saveTiles(boardId: string, tiles: NewTile[]): Promise<void>;
  listQueue(): Promise<QueueItem[]>;
  /** Ajoute ou remplace. */
  saveQueue(items: QueueItem[]): Promise<void>;
  removeFromQueue(uris: string[]): Promise<void>;
  listPins(): Promise<Pin[]>;
  savePins(pins: Pin[]): Promise<void>;
  listRecoEdits(): Promise<RecoEdit[]>;
  saveRecoEdit(r: RecoEdit): Promise<void>;
}

export const MIN_TILES = 5;
export const MAX_TILES = 8;
export const TILES_ERROR = 'Entre 5 et 8 tuiles';

/** Un tableau s'enregistre incomplet, sauf s'il est actif : l'écran de jeu en a besoin. */
export function checkTiles(count: number, active: boolean) {
  if (count > MAX_TILES || (active && count < MIN_TILES)) throw new Error(TILES_ERROR);
}

/** La base n'a pas encore les tables ou les fonctions attendues. */
export class MigrationNeededError extends Error {
  constructor() {
    super('Ta base n’est pas à jour : lance supabase/migrations/0003_preparer.sql dans Supabase, puis recharge la page.');
    this.name = 'MigrationNeededError';
  }
}

/** On écrit dans une ambiance qui n'existe plus : réessayer n'y changera rien. */
export class GoneError extends Error {
  constructor() {
    super('Cette ambiance n’existe plus.');
    this.name = 'GoneError';
  }
}

export class TwinError extends Error {
  constructor() {
    super('Une ambiance porte déjà ce nom.');
    this.name = 'TwinError';
  }
}
