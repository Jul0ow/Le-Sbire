import { SpotifyError, spotifyFetch } from './client';

export type TrackSummary = {
  uri: string;
  name: string;
  artist: string;
  durationMs: number;
  imageUrl: string | null;
};

export type CollectionSummary = {
  kind: 'playlist' | 'album';
  id: string;
  name: string;
  owner: string;
  imageUrl: string | null;
};

const BASE_URL = 'https://api.spotify.com/v1';

type Image = { url: string };
type RawArtist = { name: string };
type RawTrack = {
  type?: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists?: RawArtist[];
  album?: { images?: Image[] };
};
type RawPlaylist = { id: string; name: string; owner?: { display_name?: string | null; id?: string }; images?: Image[] };
type RawAlbum = { id: string; name: string; artists?: RawArtist[]; images?: Image[] };
type Page<T> = { items: (T | null)[]; next?: string | null };

const firstImage = (images?: Image[]): string | null => images?.[0]?.url ?? null;
const joinArtists = (artists?: RawArtist[]): string => (artists ?? []).map((a) => a.name).join(', ');

function toTrack(t: RawTrack, fallbackImage?: string | null): TrackSummary {
  return {
    uri: t.uri,
    name: t.name,
    artist: joinArtists(t.artists),
    durationMs: t.duration_ms,
    imageUrl: firstImage(t.album?.images) ?? fallbackImage ?? null,
  };
}

function toPlaylist(p: RawPlaylist): CollectionSummary {
  return {
    kind: 'playlist',
    id: p.id,
    name: p.name,
    owner: p.owner?.display_name || p.owner?.id || '',
    imageUrl: firstImage(p.images),
  };
}

function toAlbum(a: RawAlbum): CollectionSummary {
  return { kind: 'album', id: a.id, name: a.name, owner: joinArtists(a.artists), imageUrl: firstImage(a.images) };
}

function nonNull<T>(items: (T | null)[] | undefined): T[] {
  return (items ?? []).filter((i): i is T => i != null);
}

/** Parcourt toutes les pages ; `next` est une URL absolue, on la rend relative à l'API. */
async function fetchAll<T>(firstPath: string): Promise<T[]> {
  const out: T[] = [];
  let path: string | null = firstPath;
  while (path) {
    const page: Page<T> | null = await spotifyFetch<Page<T>>(path);
    if (!page) break;
    out.push(...nonNull(page.items));
    path = page.next ? page.next.replace(BASE_URL, '') : null;
  }
  return out;
}

export const catalog = {
  async search(q: string, offset = 0) {
    const params = new URLSearchParams({ q, type: 'track,playlist,album', limit: '10', offset: String(offset) });
    const r = await spotifyFetch<{
      tracks?: Page<RawTrack>;
      playlists?: Page<RawPlaylist>;
      albums?: Page<RawAlbum>;
    }>(`/search?${params.toString()}`);
    return {
      tracks: nonNull(r?.tracks?.items).map((t) => toTrack(t)),
      playlists: nonNull(r?.playlists?.items).map(toPlaylist),
      albums: nonNull(r?.albums?.items).map(toAlbum),
    };
  },

  async myPlaylists(): Promise<CollectionSummary[]> {
    return (await fetchAll<RawPlaylist>('/me/playlists?limit=50')).map(toPlaylist);
  },

  async collectionTracks(c: CollectionSummary): Promise<TrackSummary[]> {
    if (c.kind === 'album') {
      const tracks = await fetchAll<RawTrack>(`/albums/${c.id}/tracks?limit=50`);
      return tracks.map((t) => toTrack(t, c.imageUrl));
    }
    try {
      const entries = await fetchAll<{ item?: RawTrack | null }>(`/playlists/${c.id}/items?limit=100`);
      return entries
        .map((e) => e.item)
        .filter((t): t is RawTrack => t != null && t.type === 'track')
        .map((t) => toTrack(t, c.imageUrl));
    } catch (e) {
      if (e instanceof SpotifyError && e.status === 404) {
        throw new SpotifyError('Playlist non lisible (playlist éditoriale Spotify ?)', 404, 'unreadable');
      }
      throw e;
    }
  },
};
