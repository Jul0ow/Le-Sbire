import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/data/supabase';
import { tokenStore } from '@/spotify/tokenStore';

export type AuthStatus = 'loading' | 'signedOut' | 'needsSpotify' | 'ready';

const listeners = new Set<() => void>();

/** À appeler après avoir écrit ou effacé les jetons Spotify, pour que la garde se recalcule. */
export function notifyTokensChanged() {
  listeners.forEach((l) => l());
}

export function useAuthState(): { status: AuthStatus } {
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [hasTokens, setHasTokens] = useState<boolean | null>(null);

  const checkTokens = useCallback(async () => {
    try {
      setHasTokens((await tokenStore.get()) !== null);
    } catch {
      setHasTokens(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data }) => alive && setHasSession(data.session !== null))
      .catch(() => alive && setHasSession(false));
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setHasSession(session !== null);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    checkTokens();
    listeners.add(checkTokens);
    return () => {
      listeners.delete(checkTokens);
    };
  }, [checkTokens]);

  if (hasSession === null || hasTokens === null) return { status: 'loading' };
  if (!hasSession) return { status: 'signedOut' };
  if (!hasTokens) return { status: 'needsSpotify' };
  return { status: 'ready' };
}
