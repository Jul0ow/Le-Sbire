/**
 * Connexion sur le web, dans le même onglet. La fenêtre à part d'expo-web-browser perd la réponse
 * quand le navigateur coupe le lien entre les deux fenêtres : la connexion échouait sans message.
 */
const KEY = 'spotify.login';

type Pending = { state: string; codeVerifier: string; returnTo: string };

export function rememberLogin(state: string, codeVerifier: string): void {
  const pending: Pending = { state, codeVerifier, returnTo: window.location.pathname };
  window.sessionStorage.setItem(KEY, JSON.stringify(pending));
}

/** Lit la réponse de Spotify. Une demande ne sert qu'une fois. */
export function readLoginResponse(search: string): { code: string; codeVerifier: string; returnTo: string } {
  const params = new URLSearchParams(search);
  const raw = window.sessionStorage.getItem(KEY);
  window.sessionStorage.removeItem(KEY);

  const refused = params.get('error');
  if (refused === 'access_denied') throw new Error('Connexion refusée dans Spotify.');
  if (refused) throw new Error(`Spotify a refusé la connexion (${refused}).`);

  const pending = raw ? (JSON.parse(raw) as Pending) : null;
  const code = params.get('code');
  if (!pending || !code || params.get('state') !== pending.state) {
    throw new Error('Demande de connexion introuvable. Relance-la depuis la même adresse, http://127.0.0.1:8081.');
  }
  return { code, codeVerifier: pending.codeVerifier, returnTo: pending.returnTo };
}
