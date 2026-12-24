import { useCallback } from 'react';
import { Platform } from 'react-native';
import {
  exchangeCodeAsync,
  ResponseType,
  useAuthRequest,
  type DiscoveryDocument,
} from 'expo-auth-session';
import { tokenStore, type SpotifyTokens } from './tokenStore';
import { readLoginResponse, rememberLogin } from './webLogin';

export type { SpotifyTokens };

export const SPOTIFY_SCOPES = [
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
];

const discovery: DiscoveryDocument = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

const REFRESH_MARGIN_MS = 60_000;

export type SpotifyAuthErrorReason = 'expired' | 'network';

export class SpotifyAuthError extends Error {
  readonly reason: SpotifyAuthErrorReason;
  constructor(message: string, reason: SpotifyAuthErrorReason = 'expired') {
    super(message);
    this.name = 'SpotifyAuthError';
    this.reason = reason;
  }
}

function clientId(): string {
  return process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';
}

/**
 * Natif : `lesbire://callback`. Web : `${origin}/callback`.
 * Attention : Spotify refuse `localhost`. En dev web, ouvrir l'app sur
 * http://127.0.0.1:8081 (et enregistrer http://127.0.0.1:8081/callback dans le dashboard).
 */
export function redirectUri(): string {
  if (Platform.OS === 'web') {
    // Rendu statique (serveur) : pas de window.
    return typeof window !== 'undefined' ? `${window.location.origin}/callback` : '';
  }
  return 'lesbire://callback';
}

type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number };

let refreshing: Promise<string> | null = null;

async function refresh(current: SpotifyTokens): Promise<string> {
  let res: Response;
  try {
    res = await fetch(discovery.tokenEndpoint!, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: current.refreshToken,
        client_id: clientId(),
      }).toString(),
    });
  } catch {
    // erreur transitoire : on garde les jetons
    throw new SpotifyAuthError('Rafraîchissement du jeton Spotify impossible (réseau).', 'network');
  }
  if (res.status === 400 || res.status === 401) {
    // invalid_grant : le refresh token n'est plus valable
    await tokenStore.clear();
    throw new SpotifyAuthError('Session Spotify expirée, reconnexion nécessaire.', 'expired');
  }
  if (!res.ok) {
    // 429, 5xx : transitoire, on garde les jetons
    throw new SpotifyAuthError('Rafraîchissement du jeton Spotify indisponible.', 'network');
  }
  const body = (await res.json()) as TokenResponse;
  await tokenStore.set({
    accessToken: body.access_token,
    refreshToken: body.refresh_token ?? current.refreshToken,
    expiresAt: Date.now() + body.expires_in * 1000,
  });
  return body.access_token;
}

export async function getValidAccessToken(): Promise<string> {
  const tokens = await tokenStore.get();
  if (!tokens) throw new SpotifyAuthError('Non connecté à Spotify.');
  if (tokens.expiresAt - Date.now() >= REFRESH_MARGIN_MS) return tokens.accessToken;
  // un seul rafraîchissement à la fois (le refresh token peut être à usage unique)
  refreshing ??= refresh(tokens).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

/** Force un rafraîchissement (ex. après un 401), en partageant le vol unique en cours. */
export async function forceRefreshAccessToken(): Promise<string> {
  if (refreshing) return refreshing;
  const tokens = await tokenStore.get();
  if (!tokens) throw new SpotifyAuthError('Non connecté à Spotify.');
  refreshing ??= refresh(tokens).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

async function exchangeCode(code: string, codeVerifier: string): Promise<void> {
  const t = await exchangeCodeAsync(
    { clientId: clientId(), code, redirectUri: redirectUri(), extraParams: { code_verifier: codeVerifier } },
    discovery,
  );
  if (!t.refreshToken) throw new SpotifyAuthError('Aucun refresh token reçu.');
  await tokenStore.set({
    accessToken: t.accessToken,
    refreshToken: t.refreshToken,
    expiresAt: Date.now() + (t.expiresIn ?? 3600) * 1000,
  });
}

/** Page de retour (web) : enregistre les jetons et rend l'adresse d'où la connexion est partie. */
export async function finishWebLogin(search: string): Promise<string> {
  const { code, codeVerifier, returnTo } = readLoginResponse(search);
  await exchangeCode(code, codeVerifier);
  return returnTo;
}

/** Natif : attend la fin de la connexion. Web : quitte la page, la suite se passe dans `finishWebLogin`. */
export function useSpotifyLogin(): { login(): Promise<void>; ready: boolean } {
  const [request, , promptAsync] = useAuthRequest(
    {
      clientId: clientId(),
      scopes: SPOTIFY_SCOPES,
      redirectUri: redirectUri(),
      responseType: ResponseType.Code,
      usePKCE: true,
    },
    discovery,
  );

  const login = useCallback(async () => {
    if (Platform.OS === 'web') {
      if (!request?.url || !request.codeVerifier) throw new SpotifyAuthError('Connexion pas encore prête.');
      rememberLogin(request.state, request.codeVerifier);
      window.location.assign(request.url);
      return;
    }
    const result = await promptAsync();
    if (result.type !== 'success') return;
    if (!request?.codeVerifier) throw new SpotifyAuthError('Code verifier PKCE manquant.');
    try {
      await exchangeCode(result.params.code, request.codeVerifier);
    } catch (e) {
      if (e instanceof SpotifyAuthError) throw e;
      throw new SpotifyAuthError('Échec de la connexion Spotify.');
    }
  }, [promptAsync, request]);

  return { login, ready: request !== null };
}
