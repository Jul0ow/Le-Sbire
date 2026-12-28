import type { SupabaseClient } from '@supabase/supabase-js';
import type { Ambiance, Board, Pin, QueueItem, RecoEdit, Tile, TrackEntry } from '../domain/types';
import { GoneError, MigrationNeededError, TwinError, type LibraryRepo } from './repo';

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

const toBoard = (r: Row): Board => ({
  id: r.id,
  name: r.name,
  isActive: r.is_active,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  playedAt: r.played_at,
});

const toTile = (r: Row): Tile => ({
  id: r.id,
  boardId: r.board_id,
  position: r.position,
  ambianceId: r.ambiance_id,
  label: r.label ?? null,
});

const toQueueItem = (r: Row): QueueItem => ({
  uri: r.track_uri,
  name: r.name,
  artist: r.artist,
  durationMs: r.duration_ms,
  imageUrl: r.image_url ?? null,
  rank: r.rank,
  state: r.state,
  inRun: r.in_run,
  skips: r.skips,
  handledAt: r.handled_at ?? null,
});

const toPin = (r: Row): Pin => ({ slot: r.slot, ambianceId: r.ambiance_id });

const toRecoEdit = (r: Row): RecoEdit => ({
  kind: r.kind,
  id: r.spotify_id,
  name: r.name,
  owner: r.owner ?? null,
  place: r.place ?? null,
  hidden: r.hidden,
});

/** Table, colonne ou fonction absente, vue par PostgREST ou par Postgres. */
const MISSING = ['PGRST202', 'PGRST204', 'PGRST205', '42P01', '42703', '42883'];

type Failure = { message: string; code?: string };

function check<T>(res: { data: T; error: Failure | null }): T {
  if (!res.error) return res.data;
  const { code = '', message } = res.error;
  if (MISSING.includes(code)) throw new MigrationNeededError();
  if (code === '23505' && message.includes('ambiances_name_idx')) throw new TwinError();
  // Clé étrangère : la ligne visée a été supprimée entre-temps.
  if (code === '23503') throw new GoneError();
  throw new Error(message);
}

/** Supabase rend 1000 lignes au plus par requête. */
const PAGE = 1000;
/** Lignes envoyées ou adresses citées par requête. */
const CHUNK = 200;

async function allRows(page: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: Failure | null }>) {
  const out: Row[] = [];
  for (let from = 0; ; from += PAGE) {
    const rows = check(await page(from, from + PAGE - 1)) ?? [];
    out.push(...rows);
    if (rows.length < PAGE) return out;
  }
}

function chunks<T>(list: T[]): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += CHUNK) out.push(list.slice(i, i + CHUNK));
  return out;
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
    async patchAmbiance({ id, place, nuance, volumeOffset, motif }) {
      const row: Row = {};
      if (place !== undefined) row.place = place;
      if (nuance !== undefined) row.nuance = nuance;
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
    async listAllEntries() {
      const rows = await allRows((from, to) =>
        db.from('track_entries').select('*').order('ambiance_id').order('track_uri').range(from, to),
      );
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
    async markPlayed(id) {
      check(await db.from('boards').update({ played_at: new Date().toISOString() }).eq('id', id));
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
    async listAllTiles() {
      const rows = await allRows((from, to) =>
        db.from('tiles').select('*').order('board_id').order('position').range(from, to),
      );
      return rows.map(toTile);
    },
    async saveTiles(boardId, tiles) {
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
    async listQueue() {
      const rows = await allRows((from, to) =>
        db.from('triage_queue').select('*').order('rank').order('track_uri').range(from, to),
      );
      return rows.map(toQueueItem);
    },
    async saveQueue(items) {
      for (const part of chunks(items)) {
        const rows = part.map((q) => ({
          track_uri: q.uri,
          name: q.name,
          artist: q.artist,
          duration_ms: q.durationMs,
          image_url: q.imageUrl,
          rank: q.rank,
          state: q.state,
          in_run: q.inRun,
          skips: q.skips,
          handled_at: q.handledAt,
        }));
        check(await db.from('triage_queue').upsert(rows, { onConflict: 'user_id,track_uri' }));
      }
    },
    async removeFromQueue(uris) {
      for (const part of chunks(uris)) check(await db.from('triage_queue').delete().in('track_uri', part));
    },
    async listPins() {
      return (check(await db.from('pins').select('*').order('slot')) ?? []).map(toPin);
    },
    async savePins(pins) {
      check(await db.rpc('save_pins', { p_pins: pins.map((p) => ({ slot: p.slot, ambiance_id: p.ambianceId })) }));
    },
    async listRecoEdits() {
      return (check(await db.from('recommendations').select('*').order('created_at')) ?? []).map(toRecoEdit);
    },
    async saveRecoEdit(r) {
      const row = { kind: r.kind, spotify_id: r.id, name: r.name, owner: r.owner, place: r.place, hidden: r.hidden };
      check(await db.from('recommendations').upsert(row, { onConflict: 'user_id,kind,spotify_id' }));
    },
  };
}
