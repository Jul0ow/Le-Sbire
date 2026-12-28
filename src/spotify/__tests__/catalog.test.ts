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

import { catalog, withoutRepeats, type CollectionSummary } from '../catalog';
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
  it('cherche par 10, avec décalage, et borne le total à ce que Spotify laisse lire', async () => {
    fetchMock.mockResolvedValueOnce(
      res(200, {
        tracks: { items: [track('1'), null], total: 4000 },
        playlists: { items: [null, { id: 'p1', name: 'P', owner: { display_name: 'Moi' }, images: [{ url: 'pi' }], items: { total: 12 } }] },
        artists: { items: [{ id: 'a1', name: 'Al', images: [] }] },
      }),
    );
    const r = await catalog.search('orage', ['track', 'artist', 'playlist'], 20);
    const url = calledUrl(0);
    expect(url).toContain('limit=10');
    expect(url).toContain('offset=20');
    expect(url).toContain('type=track%2Cartist%2Cplaylist');
    expect(r.tracks).toEqual([{ uri: 'spotify:track:1', name: 'T1', artist: 'A, B', durationMs: 1000, imageUrl: 'img-1' }]);
    expect(r.trackTotal).toBe(1000);
    expect(r.playlists).toEqual([{ kind: 'playlist', id: 'p1', name: 'P', owner: 'Moi', imageUrl: 'pi', count: 12 }]);
    expect(r.artists).toEqual([{ kind: 'artist', id: 'a1', name: 'Al', owner: '', imageUrl: null }]);
  });

  it('une playlist disparue ou privée rend null', async () => {
    fetchMock.mockResolvedValueOnce(res(404, { error: { message: 'x' } }));
    expect(await catalog.playlist('p1')).toBeNull();
  });

  it('morceaux d’un artiste : ses albums par 10, lus ensemble, puis la suite', async () => {
    const page = (ids: string[], next: string | null) => res(200, { items: ids.map((id) => ({ id, name: id })), next });
    fetchMock
      .mockResolvedValueOnce(page(['a', 'b'], 'x'))
      .mockResolvedValueOnce(page(['c'], 'x'))
      .mockResolvedValueOnce(
        res(200, {
          albums: [
            { id: 'a', name: 'a', images: [{ url: 'cover' }], tracks: { items: [{ ...track('1'), album: undefined }], next: null } },
            null,
          ],
        }),
      );
    const r = await catalog.artistTracks('z');
    expect(calledUrl(0)).toContain('/artists/z/albums?include_groups=album,single&limit=10&offset=0');
    expect(calledUrl(1)).toContain('offset=10');
    expect(calledUrl(2)).toContain('/albums?ids=a,b,c');
    expect(r).toEqual({ tracks: [expect.objectContaining({ uri: 'spotify:track:1', imageUrl: 'cover' })], next: 20 });
  });

  it('repère les morceaux disparus ou devenus illisibles, par lots de 50', async () => {
    const uris = Array.from({ length: 51 }, (_, i) => `spotify:track:${i}`);
    fetchMock
      .mockResolvedValueOnce(
        res(200, { tracks: uris.slice(0, 50).map((_, i) => (i === 0 ? null : { ...track(String(i)), is_playable: i !== 1 })) }),
      )
      .mockResolvedValueOnce(res(200, { tracks: [track('50')] }));
    const r = await catalog.trackStates(uris);
    expect(uris.filter((u) => !r.get(u)?.available)).toEqual(['spotify:track:0', 'spotify:track:1']);
    expect(r.get('spotify:track:50')).toEqual({ available: true, imageUrl: 'img-50' });
  });

  it('un titre répété entre single et album ne sort qu’une fois', () => {
    const t = (uri: string, name: string) => ({ uri, name, artist: 'A', durationMs: 1, imageUrl: null });
    expect(withoutRepeats([t('1', 'Forêt'), t('2', 'Foret'), t('3', 'Mer')]).map((x) => x.uri)).toEqual(['1', '3']);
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

  it('playlistTracks reads items.item and skips episodes/nulls', async () => {
    fetchMock.mockResolvedValueOnce(
      res(200, {
        items: [{ item: track('1') }, { item: null }, { item: { type: 'episode', uri: 'e' } }, { item: track('2') }],
        next: null,
      }),
    );
    const r = await catalog.playlistTracks(pl);
    expect(calledUrl(0)).toContain('/playlists/p1/items?limit=100');
    expect(r.map((t) => t.uri)).toEqual(['spotify:track:1', 'spotify:track:2']);
  });

  it('404 playlist gives explicit message', async () => {
    fetchMock.mockResolvedValueOnce(res(404, { error: { message: 'Not found' } }));
    const err = await catalog.playlistTracks(pl).catch((e) => e);
    expect(err).toBeInstanceOf(SpotifyError);
    expect(err.kind).toBe('unreadable');
    expect(err.message).toBe('Spotify ne laisse pas lire cette playlist.');
    expect(describeSpotifyError(err)).toBe('Spotify ne laisse pas lire cette playlist.');
  });
});
