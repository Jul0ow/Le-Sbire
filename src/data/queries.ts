import { createContext, createElement, useContext, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Tile } from '../domain/types';
import type { AmbiancePatch, LibraryRepo } from './repo';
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
  entriesAll: ['entries'] as const,
  toReview: ['toReview'] as const,
  boards: ['boards'] as const,
  tiles: (boardId: string) => ['tiles', boardId] as const,
  tilesAll: ['tiles'] as const,
  activeBoard: ['activeBoard'] as const,
};

export const useAmbiances = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.ambiances, queryFn: () => repo.listAmbiances() });
};

export const useEntries = (ambianceId: string) => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.entries(ambianceId), queryFn: () => repo.listEntries(ambianceId) });
};

export const useToReview = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.toReview, queryFn: () => repo.listToReview() });
};

export const useBoards = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.boards, queryFn: () => repo.listBoards() });
};

export const useTiles = (boardId: string) => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.tiles(boardId), queryFn: () => repo.listTiles(boardId) });
};

export const useActiveBoard = () => {
  const repo = useRepo();
  return useQuery({ queryKey: keys.activeBoard, queryFn: () => repo.getActiveBoard() });
};

// Mutations : chaque écriture invalide les clés qu'elle peut avoir changées.
function useRepoMutation<V>(
  run: (repo: LibraryRepo, v: V) => Promise<unknown>,
  invalidate: (readonly unknown[])[],
) {
  const repo = useRepo();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: V) => run(repo, v),
    onSuccess: () => Promise.all(invalidate.map((queryKey) => qc.invalidateQueries({ queryKey }))),
  });
}

const entryKeys = [keys.entriesAll, keys.toReview];

export const useSaveAmbiance = () =>
  useRepoMutation<Parameters<LibraryRepo['saveAmbiance']>[0]>(
    (r, v) => r.saveAmbiance(v),
    [keys.ambiances],
  );
export const usePatchAmbiance = () =>
  useRepoMutation<AmbiancePatch>((r, v) => r.patchAmbiance(v), [keys.ambiances]);
export const useDeleteAmbiance = () =>
  useRepoMutation<string>((r, id) => r.deleteAmbiance(id), [
    keys.ambiances,
    ...entryKeys,
    keys.tilesAll,
    keys.activeBoard,
  ]);
export const useMergeAmbiances = () =>
  useRepoMutation<{ sourceId: string; targetId: string }>(
    (r, v) => r.mergeAmbiances(v.sourceId, v.targetId),
    [keys.ambiances, ...entryKeys, keys.tilesAll, keys.activeBoard],
  );
export const useUpsertEntry = () =>
  useRepoMutation<Parameters<LibraryRepo['upsertEntry']>[0]>((r, e) => r.upsertEntry(e), entryKeys);
export const useRemoveEntry = () =>
  useRepoMutation<{ ambianceId: string; trackUri: string }>(
    (r, v) => r.removeEntry(v.ambianceId, v.trackUri),
    entryKeys,
  );
export const useRecordSkip = () =>
  useRepoMutation<{ ambianceId: string; trackUri: string }>(
    (r, v) => r.recordSkip(v.ambianceId, v.trackUri),
    entryKeys,
  );
export const useResetSkips = () =>
  useRepoMutation<{ ambianceId: string; trackUri: string }>(
    (r, v) => r.resetSkips(v.ambianceId, v.trackUri),
    entryKeys,
  );
export const useSaveBoard = () =>
  useRepoMutation<Parameters<LibraryRepo['saveBoard']>[0]>(
    (r, b) => r.saveBoard(b),
    [keys.boards, keys.activeBoard],
  );
export const useDeleteBoard = () =>
  useRepoMutation<string>((r, id) => r.deleteBoard(id), [
    keys.boards,
    keys.tilesAll,
    keys.activeBoard,
  ]);
export const useSetActiveBoard = () =>
  useRepoMutation<string>((r, id) => r.setActiveBoard(id), [keys.boards, keys.activeBoard]);
export const useSaveTiles = () =>
  useRepoMutation<{ boardId: string; tiles: Omit<Tile, 'id' | 'boardId'>[] }>(
    (r, v) => r.saveTiles(v.boardId, v.tiles),
    [keys.tilesAll, keys.activeBoard],
  );
