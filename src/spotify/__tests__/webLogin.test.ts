import { readLoginResponse, rememberLogin } from '../webLogin';

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.assign(window, {
    location: { pathname: '/lab' },
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
  rememberLogin('etat', 'verif');
});

it('rend le code, le vérificateur et la page de départ, une seule fois', () => {
  expect(readLoginResponse('?code=abc&state=etat')).toEqual({ code: 'abc', codeVerifier: 'verif', returnTo: '/lab' });
  expect(() => readLoginResponse('?code=abc&state=etat')).toThrow('introuvable');
});

it('refuse une réponse qui ne correspond pas à la demande', () => {
  expect(() => readLoginResponse('?code=abc&state=autre')).toThrow('introuvable');
});

it('dit pourquoi Spotify a refusé', () => {
  expect(() => readLoginResponse('?error=access_denied&state=etat')).toThrow('refusée');
});
