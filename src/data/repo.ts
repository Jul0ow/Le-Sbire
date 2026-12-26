import type { Ambiance, Board, Tile, TrackEntry } from '../domain/types';

export type AmbiancePatch = Pick<Ambiance, 'id'> & Partial<Pick<Ambiance, 'volumeOffset' | 'motif'>>;

export interface LibraryRepo {
  listAmbiances(): Promise<Ambiance[]>;
  saveAmbiance(a: Omit<Ambiance, 'id'> & { id?: string }): Promise<Ambiance>;
  /** Ne touche que les champs donnés : le reste a pu changer sur un autre appareil. */
  patchAmbiance(a: AmbiancePatch): Promise<void>;
  deleteAmbiance(id: string): Promise<void>;
  mergeAmbiances(sourceId: string, targetId: string): Promise<void>;
  listEntries(ambianceId: string): Promise<TrackEntry[]>;
  entriesForTrack(trackUri: string): Promise<TrackEntry[]>;
  upsertEntry(e: Omit<TrackEntry, 'skipCount'> & { skipCount?: number }): Promise<void>;
  removeEntry(ambianceId: string, trackUri: string): Promise<void>;
  recordSkip(ambianceId: string, trackUri: string): Promise<void>;
  listToReview(): Promise<TrackEntry[]>;
  resetSkips(ambianceId: string, trackUri: string): Promise<void>;
  listBoards(): Promise<Board[]>;
  saveBoard(b: Omit<Board, 'id' | 'isActive'> & { id?: string }): Promise<Board>;
  deleteBoard(id: string): Promise<void>;
  setActiveBoard(id: string): Promise<void>;
  getActiveBoard(): Promise<{ board: Board; tiles: Tile[] } | null>;
  listTiles(boardId: string): Promise<Tile[]>;
  saveTiles(boardId: string, tiles: Omit<Tile, 'id' | 'boardId'>[]): Promise<void>;
}

export const TILES_ERROR = 'Entre 5 et 8 tuiles';
