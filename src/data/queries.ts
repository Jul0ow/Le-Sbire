import { createContext, createElement, useContext, useRef, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Ambiance, Pin, RecoEdit, TrackEntry } from '../domain/types';
import type { AmbiancePatch, LibraryRepo, NewTile } from './repo';
import { supabase } from './supabase';
import { createSupabaseRepo } from './supabaseRepo';

let defaultRepo: LibraryRepo | null = null;
const getDefaultRepo = () => (defaultRepo ??= createSupabaseRepo(supabase));

const RepoContext = createContext<LibraryRepo | null>(null);

export function RepoProvider({ repo, children }: { repo: LibraryRepo; children: ReactNode }) {
  return createElement(RepoContext.Provider, { value: repo }, children);
}

export function useRepo(): LibraryRepo {
  return useContext(RepoContext) ?? getDefaultRepo();
}

export const keys = {
  ambiances: ['ambiances'] as const,
  entries: (ambianceId: string) => ['entries', ambianceId] as const,
  /** Toute la bibliothèque d'un coup. */
  allEntries: ['entries', '*'] as const,
  entriesAll: ['entries'] as const,
  boards: ['boards'] as const,
  tiles: (boardId: string) => ['tiles', boardId] as const,
  /** Les tuiles de tous les tableaux. */
  allTiles: ['tiles', '*'] as const,
  tilesAll: ['tiles'] as const,
  activeBoard: ['activeBoard'] as const,
  pins: ['pins'] as const,
  recoEdits: ['recoEdits'] as const,
};

export const useAmbiances = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.ambiances, queryFn: () => repo.listAmbiances() });
};

export const useAllEntries = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.allEntries, queryFn: () => repo.listAllEntries() });
};

export const useBoards = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.boards, queryFn: () => repo.listBoards() });
};

export const useAllTiles = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.allTiles, queryFn: () => repo.listAllTiles() });
};

export const useActiveBoard = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.activeBoard, queryFn: () => repo.getActiveBoard() });
};

export const usePins = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.pins, queryFn: () => repo.listPins() });
};

export const useRecoEdits = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.recoEdits, queryFn: () => repo.listRecoEdits() });
};

// Mutations : chaque écriture invalide les clés qu'elle peut avoir changées.
function useRepoMutation<V, R = unknown>(
  run: (repo: LibraryRepo, v: V) => Promise<R>,
  invalidate: (readonly unknown[])[],
  /** Les écritures d'une même file partent dans l'ordre. */
  scope?: string,
) {
  const repo = useRepo();
  const qc = useQueryClient();
  return useMutation({
    ...(scope ? { scope: { id: scope } } : null),
    mutationFn: (v: V) => run(repo, v),
    // Même après un échec : une partie a pu passer.
    onSettled: () => Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

/** Change la liste affichée tout de suite, puis écrit ; un échec remet la liste d'avant. */
function useOptimistic<V, T>(
  queryKey: readonly unknown[],
  change: (list: T[], v: V) => T[],
  run: (repo: LibraryRepo, v: V) => Promise<unknown>,
) {
  const repo = useRepo();
  const qc = useQueryClient();
  const mutationKey = ['optimistic', ...queryKey];
  return useMutation({
    mutationKey,
    mutationFn: (v: V) => run(repo, v),
    // Une à la fois : deux notes d'affilée sur un morceau arrivent dans l'ordre.
    scope: { id: queryKey.join('/') },
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey });
      qc.setQueryData<T[]>(queryKey, (list) => list && change(list, v));
    },
    // Une relecture partie avant l'écriture a pu rendre l'ancienne liste : on relit après la dernière.
    onSettled: () => {
      if (qc.isMutating({ mutationKey }) === 1) void qc.invalidateQueries({ queryKey });
    },
    onError: () => qc.invalidateQueries({ queryKey }),
  });
}

const libraryKeys = [keys.ambiances, keys.entriesAll, keys.tilesAll, keys.boards, keys.activeBoard, keys.pins];

export const useSaveAmbiance = () =>
  useRepoMutation<Parameters<LibraryRepo['saveAmbiance']>[0], Ambiance>((r, v) => r.saveAmbiance(v), [keys.ambiances]);
export const usePatchAmbiance = () => useRepoMutation<AmbiancePatch>((r, v) => r.patchAmbiance(v), [keys.ambiances], 'patchAmbiance');
export const useDeleteAmbiance = () => useRepoMutation<string>((r, id) => r.deleteAmbiance(id), libraryKeys);
export const useMergeAmbiances = () =>
  useRepoMutation<{ sourceId: string; targetId: string }>(
    (r, v) => r.mergeAmbiances(v.sourceId, v.targetId),
    libraryKeys,
  );

const isSame = (e: TrackEntry, v: { ambianceId: string; trackUri: string }) =>
  e.ambianceId === v.ambianceId && e.trackUri === v.trackUri;

/** Pose un rangement dans une liste. */
export const withEntry = (list: TrackEntry[], entry: TrackEntry) =>
  list.some((e) => isSame(e, entry)) ? list.map((e) => (isSame(e, entry) ? entry : e)) : [...list, entry];
export const withoutEntry = (list: TrackEntry[], v: { ambianceId: string; trackUri: string }) =>
  list.filter((e) => !isSame(e, v));

/**
 * Le téléphone compte les morceaux zappés pendant la partie : `skips` seulement pour remettre ce nombre
 * à zéro ou pour recréer une ligne.
 */
export const usePutEntry = ({ skips = false } = {}) =>
  useOptimistic<TrackEntry, TrackEntry>(keys.allEntries, withEntry, (r, { skipCount, ...e }) =>
    r.upsertEntry(skips ? { ...e, skipCount } : e),
  );
export const useRemoveEntry = () =>
  useOptimistic<{ ambianceId: string; trackUri: string }, TrackEntry>(keys.allEntries, withoutEntry, (r, v) =>
    r.removeEntry(v.ambianceId, v.trackUri),
  );

export const useSavePins = () =>
  useOptimistic<Pin[], Pin>(
    keys.pins,
    (_, pins) => pins,
    (r, pins) => r.savePins(pins),
  );
export const useSaveRecoEdit = () =>
  useOptimistic<RecoEdit, RecoEdit>(
    keys.recoEdits,
    (list, v) => [...list.filter((r) => r.kind !== v.kind || r.id !== v.id), v],
    (r, v) => r.saveRecoEdit(v),
  );

const boardKeys = [keys.boards, keys.tilesAll, keys.activeBoard];

export const useSaveBoard = () =>
  useRepoMutation<{ id: string; name: string }>((r, b) => r.saveBoard(b), [keys.boards, keys.activeBoard]);
/** Crée un tableau, vide ou avec des tuiles. */
export const useCreateBoard = () => {
  const repo = useRepo();
  const qc = useQueryClient();
  /** Tableau créé sans ses tuiles, et qu'on n'a pas pu retirer : le prochain essai le reprend. */
  const half = useRef<string | undefined>(undefined);
  return useMutation({
    mutationFn: async ({ name, tiles }: { name: string; tiles: NewTile[] }) => {
      const board = await repo.saveBoard({ id: half.current, name });
      half.current = undefined;
      try {
        if (tiles.length) await repo.saveTiles(board.id, tiles);
      } catch (e) {
        await repo.deleteBoard(board.id).catch(() => {
          half.current = board.id;
        });
        throw e;
      }
      return board;
    },
    onSettled: () => Promise.all(boardKeys.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
};
/** Nom et tuiles d'un coup, puis activation si demandée. */
export const useComposeBoard = () =>
  useRepoMutation<{ id: string; name: string; tiles: NewTile[]; activate: boolean }>(async (r, v) => {
    await r.saveTiles(v.id, v.tiles);
    await r.saveBoard({ id: v.id, name: v.name });
    if (v.activate) await r.setActiveBoard(v.id);
  }, boardKeys);
export const useDeleteBoard = () => useRepoMutation<string>((r, id) => r.deleteBoard(id), boardKeys);
export const useSetActiveBoard = () =>
  useRepoMutation<string>((r, id) => r.setActiveBoard(id), [keys.boards, keys.activeBoard]);
