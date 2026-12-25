import type { SupabaseClient } from '@supabase/supabase-js';
import type { Ambiance, Board, Tile, TrackEntry } from '../domain/types';
import { TILES_ERROR, type LibraryRepo } from './repo';

type Row = Record<string, any>;

const toAmbiance = (r: Row): Ambiance => ({
  id: r.id,
  place: r.place,
  nuance: r.nuance,
  color: r.color,
  icon: r.icon,
  volumeOffset: r.volume_offset,
  motif: r.motif ?? null,
});

const toEntry = (r: Row): TrackEntry => ({
  ambianceId: r.ambiance_id,
  trackUri: r.track_uri,
  name: r.name,
  artist: r.artist,
  durationMs: r.duration_ms,
  status: r.status,
  rating: r.rating ?? null,
  skipCount: r.skip_count,
});

const toBoard = (r: Row): Board => ({ id: r.id, name: r.name, isActive: r.is_active });

const toTile = (r: Row): Tile => ({
  id: r.id,
  boardId: r.board_id,
  position: r.position,
  ambianceId: r.ambiance_id,
  label: r.label ?? null,
});

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export function createSupabaseRepo(db: SupabaseClient): LibraryRepo {
  return {
    async listAmbiances() {
      const rows = check(await db.from('ambiances').select('*').order('created_at')) ?? [];
      return rows.map(toAmbiance);
    },
    async saveAmbiance(a) {
      const row: Row = {
        ...(a.id ? { id: a.id } : {}),
        place: a.place,
        nuance: a.nuance,
        color: a.color,
        icon: a.icon,
        volume_offset: a.volumeOffset,
      };
      // Envoyé seulement s'il est choisi : sans la migration 0002, le reste continue de marcher.
      if (a.motif) row.motif = a.motif;
      return toAmbiance(check(await db.from('ambiances').upsert(row).select().single())!);
    },
    async patchAmbiance({ id, volumeOffset, motif }) {
      const row: Row = {};
      if (volumeOffset !== undefined) row.volume_offset = volumeOffset;
      if (motif !== undefined) row.motif = motif;
      check(await db.from('ambiances').update(row).eq('id', id));
    },
    async deleteAmbiance(id) {
      check(await db.from('ambiances').delete().eq('id', id));
    },
    async mergeAmbiances(sourceId, targetId) {
      check(await db.rpc('merge_ambiances', { source: sourceId, target: targetId }));
    },
    async listEntries(ambianceId) {
      const rows = check(await db.from('track_entries').select('*').eq('ambiance_id', ambianceId)) ?? [];
      return rows.map(toEntry);
    },
    async entriesForTrack(trackUri) {
      const rows = check(await db.from('track_entries').select('*').eq('track_uri', trackUri)) ?? [];
      return rows.map(toEntry);
    },
    async upsertEntry(e) {
      // skip_count n'est inclus que s'il est fourni : l'upsert ne touche alors
      // pas la colonne existante (défaut 0 à l'insertion).
      const row: Row = {
        ambiance_id: e.ambianceId,
        track_uri: e.trackUri,
        name: e.name,
        artist: e.artist,
        duration_ms: e.durationMs,
        status: e.status,
        rating: e.rating,
      };
      if (e.skipCount !== undefined) row.skip_count = e.skipCount;
      check(await db.from('track_entries').upsert(row, { onConflict: 'ambiance_id,track_uri' }));
    },
    async removeEntry(ambianceId, trackUri) {
      check(
        await db.from('track_entries').delete().eq('ambiance_id', ambianceId).eq('track_uri', trackUri),
      );
    },
    async recordSkip(ambianceId, trackUri) {
      check(await db.rpc('record_skip', { p_ambiance: ambianceId, p_track: trackUri }));
    },
    async listToReview() {
      const rows = check(
        await db
          .from('track_entries')
          .select('*')
          .eq('status', 'kept')
          .gte('skip_count', 1)
          .order('skip_count', { ascending: false }),
      ) ?? [];
      return rows.map(toEntry);
    },
    async resetSkips(ambianceId, trackUri) {
      check(
        await db
          .from('track_entries')
          .update({ skip_count: 0 })
          .eq('ambiance_id', ambianceId)
          .eq('track_uri', trackUri),
      );
    },
    async listBoards() {
      const rows = check(await db.from('boards').select('*').order('created_at')) ?? [];
      return rows.map(toBoard);
    },
    async saveBoard(b) {
      const row: Row = b.id ? { id: b.id, name: b.name } : { name: b.name };
      return toBoard(check(await db.from('boards').upsert(row).select().single())!);
    },
    async deleteBoard(id) {
      check(await db.from('boards').delete().eq('id', id));
    },
    async setActiveBoard(id) {
      check(await db.rpc('set_active_board', { p_board: id }));
    },
    async getActiveBoard() {
      const board = check(await db.from('boards').select('*').eq('is_active', true).maybeSingle());
      if (!board) return null;
      const rows =
        check(await db.from('tiles').select('*').eq('board_id', board.id).order('position')) ?? [];
      return { board: toBoard(board), tiles: rows.map(toTile) };
    },
    async listTiles(boardId) {
      const rows = check(await db.from('tiles').select('*').eq('board_id', boardId).order('position')) ?? [];
      return rows.map(toTile);
    },
    async saveTiles(boardId, tiles) {
      if (tiles.length < 5 || tiles.length > 8) throw new Error(TILES_ERROR);
      check(
        await db.rpc('save_tiles', {
          p_board: boardId,
          p_tiles: tiles.map((t) => ({
            position: t.position,
            ambiance_id: t.ambianceId,
            label: t.label,
          })),
        }),
      );
    },
  };
}
