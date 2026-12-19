const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/catalog', () => ({
  catalog: {
    myPlaylists: jest.fn().mockResolvedValue([{ kind: 'playlist', id: 'p1', name: 'Donjon', owner: 'moi', imageUrl: null }]),
    collectionTracks: jest.fn().mockResolvedValue([
      { uri: 'spotify:track:1', name: 'T1', artist: 'A', durationMs: 1000, imageUrl: null },
      { uri: 'spotify:local:x', name: 'L', artist: 'A', durationMs: 1000, imageUrl: null },
    ]),
    search: jest.fn().mockResolvedValue({ tracks: [], playlists: [], albums: [] }),
  },
}));

import { fireEvent, screen } from '@testing-library/react-native';
import { createMemoryRepo } from '@/data/memoryRepo';
import { getTriageStore } from '@/prep/useTriage';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import Explore from '../../../app/prep/explore';

test('sending a playlist loads the queue and opens triage', async () => {
  const repo = createMemoryRepo();
  await renderWithProviders(<Explore />, { repo });
  await screen.findByText('Donjon');
  await fireEvent.press(screen.getByLabelText('Trier Donjon'));
  await screen.findByText('Donjon');
  await new Promise((r) => setTimeout(r, 0));
  expect(getTriageStore(repo).getState().queue.map((t) => t.uri)).toEqual(['spotify:track:1']);
  expect(mockPush).toHaveBeenCalledWith('/prep/triage');
});
