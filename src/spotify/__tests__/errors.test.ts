import { SpotifyAuthError } from '../auth';
import { SpotifyError } from '../client';
import { describeSpotifyError as d } from '../errors';

describe('describeSpotifyError', () => {
  it.each([
    ['no_device', 'Aucun appareil Spotify actif'],
    ['network', 'Connexion perdue'],
    ['quota', 'Quota Spotify atteint, réessaie plus tard'],
    ['rate_limited', 'Spotify est surchargé, réessaie dans un instant'],
    ['volume_unsupported', 'Cet appareil ne permet pas de régler le volume'],
    ['other', 'Erreur Spotify'],
  ] as const)('%s', (kind, msg) => {
    expect(d(new SpotifyError('x', 400, kind))).toBe(msg);
  });

  it('forbidden: Premium vs autre', () => {
    expect(d(new SpotifyError('x', 403, 'forbidden', 'PREMIUM_REQUIRED'))).toBe('Spotify Premium requis');
    expect(d(new SpotifyError('x', 403, 'forbidden'))).toMatch(/^Accès refusé par Spotify/);
  });

  it('unreadable: le message du catalogue est montré tel quel', () => {
    const msg = 'Playlist non lisible (playlist éditoriale Spotify ?)';
    expect(d(new SpotifyError(msg, 404, 'unreadable'))).toBe(msg);
  });

  it('auth expirée, auth réseau et inconnu', () => {
    expect(d(new SpotifyAuthError('x', 'expired'))).toBe('Session Spotify expirée, reconnecte-toi');
    expect(d(new SpotifyAuthError('x', 'network'))).toBe('Erreur Spotify');
    expect(d(new Error('boom'))).toBe('Erreur Spotify');
    expect(d(null)).toBe('Erreur Spotify');
  });
});
