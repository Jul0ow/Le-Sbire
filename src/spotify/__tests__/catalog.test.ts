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

import { catalog, CollectionSummary } from '../catalog';
import { SpotifyError } from '../client';
import { describeSpotifyError } from '../errors';

const fetchMock = jest.fn();

function res(status: number, body?: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => null },
    json: async () => body,
    text: async () => (body === undefined ? '' : JSON.stringify(body)),
  } as unknown as Response;
}

const calledUrl = (i: number) => fetchMock.mock.calls[i][0] as string;

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

const track = (id: string) => ({
  type: 'track',
  uri: `spotify:track:${id}`,
  name: `T${id}`,
  duration_ms: 1000,
  artists: [{ name: 'A' }, { name: 'B' }],
  album: { images: [{ url: `img-${id}` }] },
});

describe('catalog', () => {
  it('search sends limit=10 and maps three types', async () => {
    fetchMock.mockResolvedValueOnce(
      res(200, {
        tracks: { items: [track('1'), null] },
        playlists: { items: [null, { id: 'p1', name: 'P', owner: { display_name: 'Moi' }, images: [{ url: 'pi' }] }] },
        albums: { items: [{ id: 'a1', name: 'Al', artists: [{ name: 'X' }, { name: 'Y' }], images: [] }] },
      }),
    );
    const r = await catalog.search('orage', 20);
    const url = calledUrl(0);
    expect(url).toContain('/search?');
    expect(url).toContain('limit=10');
    expect(url).toContain('offset=20');
    expect(url).toContain('type=track%2Cplaylist%2Calbum');
    expect(r.tracks).toEqual([
      { uri: 'spotify:track:1', name: 'T1', artist: 'A, B', durationMs: 1000, imageUrl: 'img-1' },
    ]);
    expect(r.playlists).toEqual([{ kind: 'playlist', id: 'p1', name: 'P', owner: 'Moi', imageUrl: 'pi' }]);
    expect(r.albums).toEqual([{ kind: 'album', id: 'a1', name: 'Al', owner: 'X, Y', imageUrl: null }]);
  });

  it('myPlaylists follows next pages', async () => {
    fetchMock
      .mockResolvedValueOnce(
        res(200, {
          items: [{ id: 'p1', name: 'P1', owner: { display_name: 'o' }, images: [] }],
          next: 'https://api.spotify.com/v1/me/playlists?offset=50&limit=50',
        }),
      )
      .mockResolvedValueOnce(
        res(200, { items: [{ id: 'p2', name: 'P2', owner: { id: 'oid' }, images: [] }], next: null }),
      );
    const r = await catalog.myPlaylists();
    expect(r.map((p) => p.id)).toEqual(['p1', 'p2']);
    expect(r[1].owner).toBe('oid');
    expect(calledUrl(0)).toContain('/me/playlists?limit=50');
    expect(calledUrl(1)).toBe('https://api.spotify.com/v1/me/playlists?offset=50&limit=50');
  });

  const pl: CollectionSummary = { kind: 'playlist', id: 'p1', name: 'P', owner: 'o', imageUrl: null };

  it('collectionTracks reads items.item and skips episodes/nulls', async () => {
    fetchMock.mockResolvedValueOnce(
      res(200, {
        items: [{ item: track('1') }, { item: null }, { item: { type: 'episode', uri: 'e' } }, { item: track('2') }],
        next: null,
      }),
    );
    const r = await catalog.collectionTracks(pl);
    expect(calledUrl(0)).toContain('/playlists/p1/items?limit=100');
    expect(r.map((t) => t.uri)).toEqual(['spotify:track:1', 'spotify:track:2']);
  });

  it('collectionTracks of an album uses the collection image', async () => {
    const album: CollectionSummary = { kind: 'album', id: 'a1', name: 'Al', owner: 'X', imageUrl: 'cover' };
    fetchMock.mockResolvedValueOnce(
      res(200, {
        items: [{ uri: 'spotify:track:9', name: 'T9', duration_ms: 5, artists: [{ name: 'X' }] }],
        next: null,
      }),
    );
    const r = await catalog.collectionTracks(album);
    expect(calledUrl(0)).toContain('/albums/a1/tracks?limit=50');
    expect(r).toEqual([{ uri: 'spotify:track:9', name: 'T9', artist: 'X', durationMs: 5, imageUrl: 'cover' }]);
  });

  it('404 playlist gives explicit message', async () => {
    fetchMock.mockResolvedValueOnce(res(404, { error: { message: 'Not found' } }));
    const err = await catalog.collectionTracks(pl).catch((e) => e);
    expect(err).toBeInstanceOf(SpotifyError);
    expect(err.kind).toBe('unreadable');
    expect(err.message).toBe('Playlist non lisible (playlist éditoriale Spotify ?)');
    expect(describeSpotifyError(err)).toBe('Playlist non lisible (playlist éditoriale Spotify ?)');
  });
});
