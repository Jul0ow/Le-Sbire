import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useStore } from 'zustand';

import { createListener, positionAt, type ListenState } from './listener';

const SYNC_MS = 5000;

const listener = createListener();

export const useListener = (): ListenState => useStore(listener);

/** À poser sur une page où l'on écoute : la musique s'arrête quand on la quitte. */
export function useListeningPage() {
  useFocusEffect(
    useCallback(() => {
      const { findDevices, sync, stop } = listener.getState();
      void findDevices();
      const id = setInterval(() => void sync(), SYNC_MS);
      return () => {
        clearInterval(id);
        stop();
      };
    }, []),
  );
}

/** Position du morceau, tenue à jour chaque seconde. */
export function usePosition(): number {
  const state = useStore(listener);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  return positionAt(state, Math.max(now, state.at));
}
