import { useStore } from 'zustand';
import { useRepo } from '../data/queries';
import type { LibraryRepo } from '../data/repo';
import { createTriageStore, type TriageState, type TriageStore } from './triageStore';

// Un store par dépôt, partagé entre « Explorer » et « Trier ».
const stores = new WeakMap<LibraryRepo, TriageStore>();

export function getTriageStore(repo: LibraryRepo): TriageStore {
  let s = stores.get(repo);
  if (!s) {
    s = createTriageStore(repo);
    stores.set(repo, s);
  }
  return s;
}

export function useTriage(): TriageState {
  return useStore(getTriageStore(useRepo()));
}
