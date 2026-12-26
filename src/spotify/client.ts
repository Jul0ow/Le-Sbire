import { forceRefreshAccessToken, getValidAccessToken, SpotifyAuthError } from './auth';

const BASE_URL = 'https://api.spotify.com/v1';
const MAX_RATE_LIMIT_RETRIES = 3;

export type SpotifyErrorKind =
  | 'no_device'
  | 'forbidden'
  | 'volume_unsupported'
  | 'quota'
  | 'rate_limited'
  | 'network'
  /** Ressource illisible ; `message` est déjà destiné à l'UI. */
  | 'unreadable'
  | 'other';

export class SpotifyError extends Error {
  readonly status: number;
  readonly kind: SpotifyErrorKind;
  /** Cause Spotify (`error.reason`), ex. PREMIUM_REQUIRED, NO_ACTIVE_DEVICE. */
  readonly reason?: string;
  constructor(message: string, status: number, kind: SpotifyErrorKind, reason?: string) {
    super(message);
    this.name = 'SpotifyError';
    this.status = status;
    this.kind = kind;
    this.reason = reason;
  }
}

let sleep: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms));

/** Remplace l'attente (tests). Sans argument, rétablit l'attente réelle. */
export function setSleep(fn?: (ms: number) => Promise<void>): void {
  sleep = fn ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
}

async function token(force: boolean): Promise<string> {
  try {
    return force ? await forceRefreshAccessToken() : await getValidAccessToken();
  } catch (e) {
    if (e instanceof SpotifyAuthError && e.reason === 'network') {
      throw new SpotifyError('Réseau indisponible (jeton Spotify).', 0, 'network');
    }
    throw e;
  }
}

async function readError(res: Response): Promise<{ message?: string; reason?: string }> {
  try {
    const body = (await res.json()) as { error?: { message?: string; reason?: string } };
    return body?.error ?? {};
  } catch {
    return {};
  }
}

function toError(status: number, path: string, err: { message?: string; reason?: string }): SpotifyError {
  const msg = err.message ?? `Erreur Spotify ${status}`;
  // Sur /me/player*, un 404 signifie qu'aucun appareil ne répond : NO_ACTIVE_DEVICE, ou
  // « Device not found » (sans reason) quand l'appareil visé par device_id a disparu.
  if (status === 404 && (err.reason === 'NO_ACTIVE_DEVICE' || path.startsWith('/me/player'))) {
    return new SpotifyError(msg, status, 'no_device', err.reason);
  }
  if (status === 403) {
    const kind = path.startsWith('/me/player/volume') ? 'volume_unsupported' : 'forbidden';
    return new SpotifyError(msg, status, kind, err.reason);
  }
  if (status === 429) return new SpotifyError(msg, status, err.reason === 'QUOTA_EXCEEDED' ? 'quota' : 'rate_limited', err.reason);
  return new SpotifyError(msg, status, 'other', err.reason);
}

export async function spotifyFetch<T>(path: string, init: RequestInit = {}): Promise<T | null> {
  let accessToken = await token(false);
  let refreshed = false;
  let rateLimitRetries = 0;

  for (;;) {
    let res: Response;
    try {
      res = await fetch(`${BASE_URL}${path}`, {
        ...init,
        headers: {
          ...(init.headers as Record<string, string> | undefined),
          Authorization: `Bearer ${accessToken}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new SpotifyError('Réseau indisponible.', 0, 'network');
    }

    if (res.status === 204) return null;
    // Commandes du lecteur : rien à lire, et Spotify y répond parfois un texte qui n'est pas du JSON.
    if (res.ok && (init.method ?? 'GET') !== 'GET') return null;
    if (res.ok) {
      const text = await res.text();
      return text ? (JSON.parse(text) as T) : null;
    }

    if (res.status === 401 && !refreshed) {
      refreshed = true;
      accessToken = await token(true);
      continue;
    }

    const err = await readError(res);

    if (res.status === 429 && err.reason !== 'QUOTA_EXCEEDED' && rateLimitRetries < MAX_RATE_LIMIT_RETRIES) {
      rateLimitRetries++;
      const retryAfter = Number(res.headers.get('Retry-After'));
      await sleep((Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : 1) * 1000);
      continue;
    }

    throw toError(res.status, path, err);
  }
}
