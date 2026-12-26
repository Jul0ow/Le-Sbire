const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (k: string) => mockStore.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => {
    mockStore.set(k, v);
  }),
  deleteItemAsync: jest.fn(async (k: string) => {
    mockStore.delete(k);
  }),
}));

import { getValidAccessToken, SpotifyAuthError } from '../auth';
import { tokenStore } from '../tokenStore';

const NOW = 1_700_000_000_000;
const fetchMock = jest.fn();

function jsonResponse(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(() => {
  mockStore.clear();
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
  jest.spyOn(Date, 'now').mockReturnValue(NOW);
  process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID = 'client-123';
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('getValidAccessToken', () => {
  it('returns stored token when not expiring', async () => {
    await tokenStore.set({ accessToken: 'A', refreshToken: 'R', expiresAt: NOW + 120_000 });
    await expect(getValidAccessToken()).resolves.toBe('A');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refreshes when expiring within 60s', async () => {
    await tokenStore.set({ accessToken: 'A', refreshToken: 'R', expiresAt: NOW + 30_000 });
    fetchMock.mockResolvedValue(jsonResponse({ access_token: 'B', expires_in: 3600 }));

    await expect(getValidAccessToken()).resolves.toBe('B');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://accounts.spotify.com/api/token');
    expect(init.method).toBe('POST');
    const body = new URLSearchParams(init.body as string);
    expect(body.get('grant_type')).toBe('refresh_token');
    expect(body.get('refresh_token')).toBe('R');
    expect(body.get('client_id')).toBe('client-123');
    // pas de refresh_token dans la réponse : on garde l'ancien
    await expect(tokenStore.get()).resolves.toEqual({
      accessToken: 'B',
      refreshToken: 'R',
      expiresAt: NOW + 3600 * 1000,
    });
  });

  it('stores a rotated refresh token when provided', async () => {
    await tokenStore.set({ accessToken: 'A', refreshToken: 'R', expiresAt: NOW });
    fetchMock.mockResolvedValue(
      jsonResponse({ access_token: 'B', refresh_token: 'R2', expires_in: 3600 }),
    );
    await getValidAccessToken();
    expect((await tokenStore.get())?.refreshToken).toBe('R2');
  });

  it('keeps tokens and throws network reason when fetch throws', async () => {
    const t = { accessToken: 'A', refreshToken: 'R', expiresAt: NOW };
    await tokenStore.set(t);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await expect(getValidAccessToken()).rejects.toMatchObject({ reason: 'network' });
    await expect(tokenStore.get()).resolves.toEqual(t);
  });

  it('keeps tokens on 503', async () => {
    const t = { accessToken: 'A', refreshToken: 'R', expiresAt: NOW };
    await tokenStore.set(t);
    fetchMock.mockResolvedValue(jsonResponse({}, false, 503));
    await expect(getValidAccessToken()).rejects.toMatchObject({ reason: 'network' });
    await expect(tokenStore.get()).resolves.toEqual(t);
  });

  it('clears store on 400 invalid_grant', async () => {
    await tokenStore.set({ accessToken: 'A', refreshToken: 'R', expiresAt: NOW });
    fetchMock.mockResolvedValue(jsonResponse({ error: 'invalid_grant' }, false, 400));
    await expect(getValidAccessToken()).rejects.toMatchObject({ reason: 'expired' });
    await expect(tokenStore.get()).resolves.toBeNull();
  });

  it('clears store and throws SpotifyAuthError when refresh fails', async () => {
    await tokenStore.set({ accessToken: 'A', refreshToken: 'R', expiresAt: NOW });
    fetchMock.mockResolvedValue(jsonResponse({ error: 'invalid_grant' }, false, 400));

    await expect(getValidAccessToken()).rejects.toBeInstanceOf(SpotifyAuthError);
    await expect(tokenStore.get()).resolves.toBeNull();
  });

  it('throws SpotifyAuthError when no token is stored', async () => {
    await expect(getValidAccessToken()).rejects.toBeInstanceOf(SpotifyAuthError);
  });
});
