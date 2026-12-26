jest.mock('../auth', () => {
  class SpotifyAuthError extends Error {
    reason: 'expired' | 'network';
    constructor(m: string, reason: 'expired' | 'network' = 'expired') {
      super(m);
      this.reason = reason;
    }
  }
  return {
    SpotifyAuthError,
    getValidAccessToken: jest.fn(async () => 'tok-1'),
    forceRefreshAccessToken: jest.fn(async () => 'tok-2'),
  };
});

import { forceRefreshAccessToken, getValidAccessToken, SpotifyAuthError } from '../auth';
import { setSleep, SpotifyError, spotifyFetch } from '../client';

const fetchMock = jest.fn();
const sleepMock = jest.fn(async (_ms: number) => {});

function res(status: number, body?: unknown, headers: Record<string, string> = {}) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: (k: string) => headers[k] ?? headers[k.toLowerCase()] ?? null },
    json: async () => body,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
  } as unknown as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  sleepMock.mockClear();
  (getValidAccessToken as jest.Mock).mockClear();
  (forceRefreshAccessToken as jest.Mock).mockClear();
  global.fetch = fetchMock as unknown as typeof fetch;
  setSleep(sleepMock);
});

async function kindOf(p: Promise<unknown>) {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(SpotifyError);
    return (e as SpotifyError).kind;
  }
  throw new Error('did not throw');
}

describe('spotifyFetch', () => {
  it('prefixes the base url, sends the bearer token and parses JSON', async () => {
    fetchMock.mockResolvedValueOnce(res(200, { a: 1 }));
    await expect(spotifyFetch('/me/player')).resolves.toEqual({ a: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.spotify.com/v1/me/player');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer tok-1');
  });

  it('returns null on 204', async () => {
    fetchMock.mockResolvedValueOnce(res(204));
    await expect(spotifyFetch('/me/player')).resolves.toBeNull();
  });

  it('une commande acceptée réussit même si Spotify répond un texte qui n’est pas du JSON', async () => {
    fetchMock.mockResolvedValue({ ...res(200), text: async () => 'AAABkXyZ_q' } as unknown as Response);
    await expect(spotifyFetch('/me/player/pause', { method: 'PUT' })).resolves.toBeNull();
    // Une lecture illisible reste une erreur.
    await expect(spotifyFetch('/me/player')).rejects.toThrow(SyntaxError);
  });

  it('refreshes on 401 once', async () => {
    fetchMock.mockResolvedValueOnce(res(401, { error: { status: 401 } })).mockResolvedValueOnce(res(200, { ok: 1 }));
    await expect(spotifyFetch('/me/player')).resolves.toEqual({ ok: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(forceRefreshAccessToken).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer tok-2');
  });

  it('401 then 401 throws SpotifyError', async () => {
    fetchMock.mockResolvedValue(res(401, { error: { status: 401 } }));
    await kindOf(spotifyFetch('/me/player'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('429 QUOTA_EXCEEDED throws kind quota without retry', async () => {
    fetchMock.mockResolvedValue(res(429, { error: { status: 429, reason: 'QUOTA_EXCEEDED' } }, { 'Retry-After': '1' }));
    expect(await kindOf(spotifyFetch('/me/player'))).toBe('quota');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('429 with Retry-After retries at most 3 times', async () => {
    fetchMock.mockResolvedValue(res(429, { error: { status: 429 } }, { 'Retry-After': '2' }));
    expect(await kindOf(spotifyFetch('/me/player'))).toBe('rate_limited');
    expect(fetchMock).toHaveBeenCalledTimes(4);
    expect(sleepMock).toHaveBeenCalledTimes(3);
    expect(sleepMock).toHaveBeenCalledWith(2000);
  });

  it('429 then 200 succeeds after waiting', async () => {
    fetchMock.mockResolvedValueOnce(res(429, {}, { 'Retry-After': '1' })).mockResolvedValueOnce(res(200, { z: 1 }));
    await expect(spotifyFetch('/x')).resolves.toEqual({ z: 1 });
    expect(sleepMock).toHaveBeenCalledWith(1000);
  });

  it('404 NO_ACTIVE_DEVICE maps to kind no_device', async () => {
    fetchMock.mockResolvedValue(res(404, { error: { reason: 'NO_ACTIVE_DEVICE' } }));
    expect(await kindOf(spotifyFetch('/me/player/play'))).toBe('no_device');
  });

  it('403 on /me/player/volume maps to kind volume_unsupported', async () => {
    fetchMock.mockResolvedValue(res(403, { error: { message: 'Cannot control device volume' } }));
    expect(await kindOf(spotifyFetch('/me/player/volume?volume_percent=5', { method: 'PUT' }))).toBe('volume_unsupported');
  });

  it('exposes Spotify error.reason on SpotifyError', async () => {
    fetchMock.mockResolvedValue(res(403, { error: { reason: 'PREMIUM_REQUIRED' } }));
    const e = (await spotifyFetch('/me/player/play', { method: 'PUT' }).catch((x: unknown) => x)) as SpotifyError;
    expect(e.reason).toBe('PREMIUM_REQUIRED');
  });

  it('other 403 maps to forbidden', async () => {
    fetchMock.mockResolvedValue(res(403, { error: { reason: 'PREMIUM_REQUIRED' } }));
    expect(await kindOf(spotifyFetch('/me/player/play', { method: 'PUT' }))).toBe('forbidden');
  });

  it('network failure maps to kind network', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    expect(await kindOf(spotifyFetch('/me/player'))).toBe('network');
  });

  it('auth network error maps to kind network, expired propagates', async () => {
    (getValidAccessToken as jest.Mock).mockRejectedValueOnce(new SpotifyAuthError('x', 'network'));
    expect(await kindOf(spotifyFetch('/me/player'))).toBe('network');
    (getValidAccessToken as jest.Mock).mockRejectedValueOnce(new SpotifyAuthError('x', 'expired'));
    await expect(spotifyFetch('/me/player')).rejects.toBeInstanceOf(SpotifyAuthError);
  });

  it('404 "Device not found" without reason on /me/player* maps to no_device', async () => {
    fetchMock.mockResolvedValue(res(404, { error: { status: 404, message: 'Device not found' } }));
    const e = (await spotifyFetch('/me/player/play?device_id=gone', { method: 'PUT' }).catch((x: unknown) => x)) as SpotifyError;
    expect(e).toBeInstanceOf(SpotifyError);
    expect(e.kind).toBe('no_device');
    expect(e.message).toBe('Device not found');
    fetchMock.mockResolvedValue(res(404, {}));
    expect(await kindOf(spotifyFetch('/me/player/volume?volume_percent=5&device_id=gone', { method: 'PUT' }))).toBe('no_device');
  });

  it('404 outside /me/player stays other', async () => {
    fetchMock.mockResolvedValue(res(404, { error: { status: 404, message: 'Not found' } }));
    expect(await kindOf(spotifyFetch('/playlists/x/items'))).toBe('other');
  });
});

