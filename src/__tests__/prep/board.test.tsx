let mockBoardId = 'b1';
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: mockBoardId }),
}));
jest.mock('@/data/supabase', () => ({ supabase: {} }));

import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { createMemoryRepo } from '@/data/memoryRepo';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import BoardEditor from '../../../app/prep/board/[id]';
import Boards from '../../../app/prep/boards';

const base = { color: '#E5484D', icon: 'tree', volumeOffset: 0 };

async function ambiances(repo: ReturnType<typeof createMemoryRepo>, n: number, fillFirst = false) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const a = await repo.saveAmbiance({ ...base, place: 'Lieu', nuance: `N${i}` });
    if (i === 0 && !fillFirst) continue;
    await repo.upsertEntry({
      ambianceId: a.id,
      trackUri: `spotify:track:${i}`,
      name: `T${i}`,
      artist: 'A',
      durationMs: 1000,
      status: 'kept',
      rating: null,
    });
    list.push(a);
  }
  return list;
}

test('save disabled with 4 tiles', async () => {
  const repo = createMemoryRepo();
  await ambiances(repo, 6, true);
  const board = await repo.saveBoard({ name: 'Tab' });
  mockBoardId = board.id;
  await renderWithProviders(<BoardEditor />, { repo });
  for (let i = 0; i < 4; i++) await fireEvent.press(await screen.findByLabelText(`Lieu › N${i}`));
  expect(screen.getByText('Entre 5 et 8 tuiles')).toBeTruthy();
  expect(screen.getByLabelText('Enregistrer').props.accessibilityState.disabled).toBe(true);
  await fireEvent.press(screen.getByLabelText('Lieu › N4'));
  expect(screen.queryByText('Entre 5 et 8 tuiles')).toBeNull();
  await fireEvent.press(screen.getByLabelText('Enregistrer'));
  await waitFor(async () => expect(await repo.listTiles(board.id)).toHaveLength(5));
});

test('flags empty ambiance', async () => {
  const repo = createMemoryRepo();
  await ambiances(repo, 5, false); // N0 sans morceau gardé
  await renderWithProviders(<BoardEditor />, { repo });
  for (let i = 0; i < 5; i++) await fireEvent.press(await screen.findByLabelText(`Lieu › N${i}`));
  await fireEvent(screen.getByTestId('board-preview'), 'layout', { nativeEvent: { layout: { width: 390 } } });
  await waitFor(() => expect(screen.getAllByText('N0 · vide')).toHaveLength(1));
  expect(screen.getAllByLabelText(/^Lieu, N\d/)).toHaveLength(5);
});

test('activate makes board active', async () => {
  const repo = createMemoryRepo();
  const a = await repo.saveBoard({ name: 'Un' });
  await repo.saveBoard({ name: 'Deux' });
  await renderWithProviders(<Boards />, { repo });
  await fireEvent.press(await screen.findByLabelText('Activer Un'));
  await waitFor(async () => expect((await repo.getActiveBoard())?.board.id).toBe(a.id));
  expect(await screen.findByText('Un · actif')).toBeTruthy();
});
