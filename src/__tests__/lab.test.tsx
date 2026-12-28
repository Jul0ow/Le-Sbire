jest.mock('@/lab/ListenTrial', () => ({ ListenTrial: () => null }));
jest.mock('@/spotify/auth', () => ({ useSpotifyLogin: () => ({ login: jest.fn(), ready: true }) }));
jest.mock('@/spotify/errors', () => ({ describeSpotifyError: () => 'Erreur Spotify' }));
jest.mock('@/spotify/player', () => ({
  getDevices: jest.fn(),
  getState: jest.fn(),
  play: jest.fn(),
  setVolume: jest.fn(),
}));
jest.mock('expo-router', () => ({ Redirect: () => null }));

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import * as player from '@/spotify/player';
import Lab from '../../app/lab';

const m = player as jest.Mocked<typeof player>;
const dev = { id: 'd', name: 'Enceinte', type: 'Speaker', isActive: true, volumePercent: 60, supportsVolume: true };

async function openWithDevice() {
  await render(<Lab />);
  await act(async () => {
    fireEvent.press(screen.getByText('Actualiser les appareils'));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  m.getDevices.mockReset().mockResolvedValue([dev]);
  m.getState.mockReset().mockResolvedValue(null);
  m.setVolume.mockReset().mockResolvedValue(undefined);
});
afterEach(() => jest.useRealTimers());

describe('lab', () => {
  it('affiche les contrôles du spike', async () => {
    await render(<Lab />);
    expect(screen.getByText('Se connecter à Spotify')).toBeTruthy();
    expect(screen.getByText('Fondu 100→0→100')).toBeTruthy();
    expect(screen.getByText('Jouer')).toBeTruthy();
  });

  it('restaure le volume après un échec en plein fondu', async () => {
    await openWithDevice();
    m.setVolume.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('x'));
    await act(async () => {
      fireEvent.press(screen.getByText('Fondu 100→0→100'));
      await jest.advanceTimersByTimeAsync(1000);
    });
    const calls = m.setVolume.mock.calls;
    expect(calls).toHaveLength(4);
    expect(calls[3]).toEqual(['d', 60]);
  });

  it('arrête le fondu au démontage et restaure le volume', async () => {
    await openWithDevice();
    await act(async () => {
      fireEvent.press(screen.getByText('Fondu 100→0→100'));
      await jest.advanceTimersByTimeAsync(300);
    });
    const before = m.setVolume.mock.calls.length;
    await screen.unmount();
    await act(async () => {
      await jest.advanceTimersByTimeAsync(6000);
    });
    const after = m.setVolume.mock.calls;
    expect(after.length).toBe(before + 1);
    expect(after[after.length - 1]).toEqual(['d', 60]);
  });
});

it('passe de « non connecté » à « connecté » sans laisser l’erreur', async () => {
  m.getState.mockRejectedValueOnce(new Error('x'));
  await render(<Lab />);
  expect(await screen.findByText('Erreur Spotify')).toBeTruthy();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(2000);
  });
  expect(screen.getByText('✓ Connecté à Spotify')).toBeTruthy();
  expect(screen.queryByText('Erreur Spotify')).toBeNull();
});
