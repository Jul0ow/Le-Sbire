const mockLogin = jest.fn();
jest.mock('@/spotify/auth', () => ({ useSpotifyLogin: () => ({ login: mockLogin, ready: true }) }));
jest.mock('@/spotify/errors', () => ({ describeSpotifyError: () => 'Session Spotify expirée, reconnecte-toi' }));
jest.mock('@/spotify/tokenStore', () => ({ tokenStore: { get: jest.fn().mockResolvedValue(null) } }));
jest.mock('@/data/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({ data: { session: { user: {} } } }),
      signInWithPassword: jest.fn(),
    },
  },
}));

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/grimoire/useGrimoireFonts', () => ({ useGrimoireFonts: () => true }));

import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import Login from '../../app/login';

const OLD = process.env;
afterEach(() => {
  process.env = OLD;
});

it('affiche la configuration manquante', async () => {
  process.env = { ...OLD, EXPO_PUBLIC_SUPABASE_URL: '', EXPO_PUBLIC_SUPABASE_KEY: 'k', EXPO_PUBLIC_SPOTIFY_CLIENT_ID: 'c' };
  await render(<Login />);
  expect(screen.getByText('Configuration manquante : EXPO_PUBLIC_SUPABASE_URL')).toBeTruthy();
});

it('affiche l’erreur Spotify via describeSpotifyError', async () => {
  mockLogin.mockRejectedValue(new Error('x'));
  await render(<Login />);
  await waitFor(() => expect(screen.getByText('Connecté')).toBeTruthy());
  fireEvent.press(screen.getByText('Se connecter à Spotify'));
  await waitFor(() => expect(screen.getByText('Session Spotify expirée, reconnecte-toi')).toBeTruthy());
});
