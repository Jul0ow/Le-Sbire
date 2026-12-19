export type Rating = 'perfect' | 'ok' | null;
export type EntryStatus = 'kept' | 'discarded';

export type Ambiance = {
  id: string;
  place: string;
  nuance: string;
  color: string;
  icon: string;
  volumeOffset: number;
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

export type Board = { id: string; name: string; isActive: boolean };

export type Tile = {
  id: string;
  boardId: string;
  position: number;
  ambianceId: string;
  label: string | null;
};
