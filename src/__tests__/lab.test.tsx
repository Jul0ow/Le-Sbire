jest.mock('@/spotify/auth', () => ({ useSpotifyLogin: () => ({ login: jest.fn(), ready: true }) }));
jest.mock('@/spotify/player', () => ({
  getDevices: jest.fn().mockResolvedValue([]),
  getState: jest.fn().mockResolvedValue(null),
  play: jest.fn(),
  setVolume: jest.fn(),
}));
jest.mock('expo-router', () => ({ Redirect: () => null }));

import { render, screen } from '@testing-library/react-native';

import Lab from '../../app/lab';

describe('lab', () => {
  it('affiche les contrôles du spike', async () => {
    await render(<Lab />);
    expect(screen.getByText('Se connecter à Spotify')).toBeTruthy();
    expect(screen.getByText('Fondu 100→0→100')).toBeTruthy();
    expect(screen.getByText('Jouer')).toBeTruthy();
  });
});
