import { plain } from '../domain/plain';
import { SpotifyError, spotifyFetch } from './client';

export type TrackSummary = {
  uri: string;
  name: string;
  artist: string;
  durationMs: number;
  imageUrl: string | null;
};

export type CollectionSummary = {
  kind: 'playlist' | 'artist';
  id: string;
  name: string;
  owner: string;
  imageUrl: string | null;
  /** Nombre de morceaux, quand Spotify le donne. */
  count?: number;
};

export type SearchKind = 'track' | 'artist' | 'playlist';
export type SearchPage = { tracks: TrackSummary[]; trackTotal: number; artists: CollectionSummary[]; playlists: CollectionSummary[] };
/** `next` : numéro du premier album de la suite, null s'il n'y en a plus. */
export type TracksPage = { tracks: TrackSummary[]; next: number | null };

/** Spotify rend 10 résultats par recherche, et pas au-delà du millième. */
export const SEARCH_PAGE = 10;
const SEARCH_MAX = 1000;
const ALBUMS_PAGE = 10;
/** Albums lus d'un coup pour un artiste. */
export const ALBUMS_STEP = 20;
/** Morceaux ou artistes demandés par lot. */
const LOT = 50;

const BASE_URL = 'https://api.spotify.com/v1';

type Image = { url: string };
type RawArtist = { id?: string; name: string; images?: Image[] };
type RawTrack = {
  type?: string;
  uri: string;
  name: string;
  duration_ms: number;
  artists?: RawArtist[];
  album?: { images?: Image[] };
  is_playable?: boolean;
};
type RawPlaylist = { id: string; name: string; owner?: { display_name?: string | null; id?: string }; images?: Image[]; items?: { total?: number }; tracks?: { total?: number } };
type RawAlbum = { id: string; name: string; artists?: RawArtist[]; images?: Image[]; tracks?: Page<RawTrack> };
type Page<T> = { items: (T | null)[]; next?: string | null; total?: number };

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
    count: p.items?.total ?? p.tracks?.total,
  };
}

const toArtist = (a: RawArtist): CollectionSummary => ({
  kind: 'artist',
  id: a.id ?? '',
  name: a.name,
  owner: '',
  imageUrl: firstImage(a.images),
});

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

/** Un artiste ressort le même titre en single puis en album : on garde le premier. */
export function withoutRepeats(tracks: TrackSummary[]): TrackSummary[] {
  const seen = new Set<string>();
  return tracks.filter((t) => {
    const key = plain(t.name);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const lots = <T>(list: T[], size: number) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));

export const catalog = {
  async search(q: string, kinds: SearchKind[], offset = 0): Promise<SearchPage> {
    const params = new URLSearchParams({
      q,
      type: kinds.join(','),
      limit: String(SEARCH_PAGE),
      offset: String(offset),
    });
    const r = await spotifyFetch<{
      tracks?: Page<RawTrack>;
      playlists?: Page<RawPlaylist>;
      artists?: Page<RawArtist>;
    }>(`/search?${params.toString()}`);
    return {
      tracks: nonNull(r?.tracks?.items).map((t) => toTrack(t)),
      trackTotal: Math.min(r?.tracks?.total ?? 0, SEARCH_MAX),
      artists: nonNull(r?.artists?.items).map(toArtist),
      playlists: nonNull(r?.playlists?.items).map(toPlaylist),
    };
  },

  async myPlaylists(): Promise<CollectionSummary[]> {
    return (await fetchAll<RawPlaylist>('/me/playlists?limit=50')).map(toPlaylist);
  },

  /** Nom, auteur, image et nombre de morceaux ; null si la playlist n'est plus lisible. */
  async playlist(id: string): Promise<CollectionSummary | null> {
    const fields = 'id,name,owner(id,display_name),images,items(total)';
    try {
      const p = await spotifyFetch<RawPlaylist>(`/playlists/${id}?fields=${encodeURIComponent(fields)}`);
      return p && toPlaylist({ ...p, id });
    } catch (e) {
      if (e instanceof SpotifyError && (e.status === 404 || e.status === 403)) return null;
      throw e;
    }
  },

  async artists(ids: string[]): Promise<CollectionSummary[]> {
    const out: CollectionSummary[] = [];
    for (const lot of lots(ids, LOT)) {
      const r = await spotifyFetch<{ artists: (RawArtist | null)[] }>(`/artists?ids=${lot.join(',')}`);
      out.push(...nonNull(r?.artists).map(toArtist));
    }
    return out;
  },

  async playlistTracks(c: Pick<CollectionSummary, 'id' | 'imageUrl'>): Promise<TrackSummary[]> {
    try {
      const entries = await fetchAll<{ item?: RawTrack | null }>(`/playlists/${c.id}/items?limit=100`);
      return entries
        .map((e) => e.item)
        .filter((t): t is RawTrack => t != null && t.type === 'track')
        .map((t) => toTrack(t, c.imageUrl));
    } catch (e) {
      if (e instanceof SpotifyError && e.status === 404) {
        throw new SpotifyError('Spotify ne laisse pas lire cette playlist.', 404, 'unreadable');
      }
      throw e;
    }
  },

  /** Morceaux d'un artiste, par ses albums : Spotify ne donne plus ses titres les plus écoutés. */
  async artistTracks(artistId: string, from = 0): Promise<TracksPage> {
    const ids: string[] = [];
    let more = true;
    for (let offset = from; more && offset < from + ALBUMS_STEP; offset += ALBUMS_PAGE) {
      const page = await spotifyFetch<Page<RawAlbum>>(
        `/artists/${artistId}/albums?include_groups=album,single&limit=${ALBUMS_PAGE}&offset=${offset}`,
      );
      ids.push(...nonNull(page?.items).map((a) => a.id));
      more = !!page?.next;
    }
    if (!ids.length) return { tracks: [], next: null };
    const r = await spotifyFetch<{ albums: (RawAlbum | null)[] }>(`/albums?ids=${ids.join(',')}`);
    const tracks: TrackSummary[] = [];
    for (const album of nonNull(r?.albums)) {
      const image = firstImage(album.images);
      tracks.push(...nonNull(album.tracks?.items).map((t) => toTrack(t, image)));
      const next = album.tracks?.next;
      if (next) tracks.push(...(await fetchAll<RawTrack>(next.replace(BASE_URL, ''))).map((t) => toTrack(t, image)));
    }
    return { tracks, next: more ? from + ALBUMS_STEP : null };
  },

  /** Pochette et disponibilité de morceaux connus. Un morceau absent de la réponse a disparu de Spotify. */
  async trackStates(uris: string[]): Promise<Map<string, { available: boolean; imageUrl: string | null }>> {
    const out = new Map<string, { available: boolean; imageUrl: string | null }>();
    for (const lot of lots(uris, LOT)) {
      const ids = lot.map((u) => u.split(':')[2]);
      // Le pays du compte passe avant `market`, qu'il faut donner pour savoir si le morceau est lisible.
      const r = await spotifyFetch<{ tracks: (RawTrack | null)[] }>(`/tracks?market=FR&ids=${ids.join(',')}`);
      if (!r) continue;
      lot.forEach((uri, i) => {
        const t = r.tracks[i];
        out.set(uri, { available: !!t && t.is_playable !== false, imageUrl: firstImage(t?.album?.images) });
      });
    }
    return out;
  },
};
