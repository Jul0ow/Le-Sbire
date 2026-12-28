import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useStore } from 'zustand';

import { useRepo } from '@/data/queries';
import type { LibraryRepo } from '@/data/repo';

import { createQueueStore, type QueueStore, type QueueStoreState } from './queueStore';

// Une file par base, partagée entre Explorer, Trier, À revoir et le menu.
const stores = new WeakMap<QueryClient, QueueStore>();

export function getQueueStore(repo: LibraryRepo, qc: QueryClient): QueueStore {
  let s = stores.get(qc);
  if (!s) {
    s = createQueueStore(repo, qc);
    stores.set(qc, s);
  }
  return s;
}

export function useQueue(): QueueStoreState {
  const store = getQueueStore(useRepo(), useQueryClient());
  const state = useStore(store);
  const { load } = state;
  useEffect(() => {
    if (!store.getState().loaded) void load();
  }, [store, load]);
  return state;
}
