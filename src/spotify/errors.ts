import { SpotifyAuthError } from './auth';
import { SpotifyError } from './client';

/** Message court en français pour une erreur Spotify ou d'authentification. */
export function describeSpotifyError(e: unknown): string {
  if (e instanceof SpotifyAuthError) {
    return e.reason === 'expired' ? 'Session Spotify expirée, reconnecte-toi' : 'Erreur Spotify';
  }
  if (e instanceof SpotifyError) {
    switch (e.kind) {
      case 'no_device':
        return 'Aucun appareil Spotify actif';
      case 'network':
        return 'Connexion perdue';
      case 'quota':
        return 'Quota Spotify atteint, réessaie plus tard';
      case 'rate_limited':
        return 'Spotify est surchargé, réessaie dans un instant';
      case 'unreadable':
        return e.message;
      case 'volume_unsupported':
        return 'Cet appareil ne permet pas de régler le volume';
      case 'forbidden':
        return e.reason === 'PREMIUM_REQUIRED'
          ? 'Spotify Premium requis'
          : "Accès refusé par Spotify (compte non autorisé dans l'app ou permission manquante)";
      default:
        return 'Erreur Spotify';
    }
  }
  return 'Erreur Spotify';
}
