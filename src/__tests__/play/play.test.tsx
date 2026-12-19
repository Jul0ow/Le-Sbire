const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/player', () => ({
  getDevices: jest.fn().mockResolvedValue([{ id: 'dev1', name: 'Salon', type: 'Speaker', isActive: true }]),
}));
jest.mock('@/spotify/tokenStore', () => ({
  prefs: { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) },
}));

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createStore } from 'zustand/vanilla';
import { EngineProvider, type EngineState, type EngineStore } from '@/audio/engine';
import { createMemoryRepo } from '@/data/memoryRepo';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import Play from '../../../app/play/index';

function mockEngine(patch: Partial<EngineState> = {}) {
  const actions = {
    selectDevice: jest.fn(),
    setMaster: jest.fn().mockResolvedValue(undefined),
    playAmbiance: jest.fn().mockResolvedValue(undefined),
    next: jest.fn().mockResolvedValue(undefined),
    togglePause: jest.fn().mockResolvedValue(undefined),
    sync: jest.fn().mockResolvedValue(undefined),
    retry: jest.fn().mockResolvedValue(undefined),
  };
  const engine: EngineStore = createStore<EngineState>()(() => ({
    deviceId: 'dev1',
    master: 50,
    currentAmbianceId: null,
    currentTrackUri: null,
    isPlaying: false,
    volumeSupported: true,
    error: null,
    lastSetVolume: null,
    ...actions,
    ...patch,
  }));
  return { engine, actions };
}

const base = { color: '#E5484D', icon: 'tree' };

async function setup(patch: Partial<EngineState> = {}, emptyFirst = false) {
  const repo = createMemoryRepo();
  const board = await repo.saveBoard({ name: 'Tab' });
  const ids: string[] = [];
  const list = [];
  for (let i = 0; i < 5; i++) {
    const a = await repo.saveAmbiance({ ...base, place: 'Forêt', nuance: `N${i}`, volumeOffset: 0 });
    ids.push(a.id);
    list.push(a);
    if (!(emptyFirst && i === 0)) {
      await repo.upsertEntry({
        ambianceId: a.id,
        trackUri: `spotify:track:${i}`,
        name: `Titre${i}`,
        artist: 'Artiste',
        durationMs: 1000,
        status: 'kept',
        rating: null,
      });
    }
  }
  await repo.saveTiles(board.id, ids.map((ambianceId, position) => ({ ambianceId, position, label: null })));
  await repo.setActiveBoard(board.id);
  const { engine, actions } = mockEngine({ currentTrackUri: 'spotify:track:1', ...patch });
  await renderWithProviders(
    <EngineProvider engine={engine}>
      <Play />
    </EngineProvider>,
    { repo },
  );
  return { ids, actions, engine };
}

test('tapping a tile calls playAmbiance with its ambianceId', async () => {
  const { ids, actions } = await setup();
  await fireEvent.press(await screen.findByLabelText('Forêt › N2'));
  expect(actions.playAmbiance).toHaveBeenCalledWith(ids[2]);
});

test('active tile highlighted', async () => {
  const { ids, engine } = await setup();
  const tile = await screen.findByLabelText('Forêt › N1');
  expect(tile.props.accessibilityState.selected).toBe(false);
  await act(async () => engine.setState({ currentAmbianceId: ids[1] }));
  expect(screen.getByLabelText('Forêt › N1').props.accessibilityState.selected).toBe(true);
  expect(screen.getByLabelText('Forêt › N0').props.accessibilityState.selected).toBe(false);
});

test('empty tile is inert', async () => {
  const { actions } = await setup({}, true);
  await waitFor(() => expect(screen.getAllByText('vide')).toHaveLength(1));
  await fireEvent.press(screen.getByLabelText('Forêt › N0'));
  expect(actions.playAmbiance).not.toHaveBeenCalled();
});

test('error line shows and retry calls engine.retry', async () => {
  const { actions } = await setup({ error: 'Quota Spotify dépassé' });
  expect(await screen.findByText('Quota Spotify dépassé')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Réessayer'));
  expect(actions.retry).toHaveBeenCalled();
});

test('fallback library plays and closes', async () => {
  const { ids, actions } = await setup();
  await fireEvent.press(await screen.findByLabelText('Toute la bibliothèque'));
  expect(await screen.findByText('Forêt')).toBeTruthy();
  await fireEvent.press(await screen.findByLabelText('Jouer Forêt › N3'));
  expect(actions.playAmbiance).toHaveBeenCalledWith(ids[3]);
  await waitFor(() => expect(screen.queryByLabelText('Jouer Forêt › N3')).toBeNull());
});

test('device sheet shown when no device selected', async () => {
  const { actions } = await setup({ deviceId: null });
  await fireEvent.press(await screen.findByLabelText('Appareil Salon'));
  await fireEvent.press(screen.getByLabelText('Commencer'));
  await waitFor(() => expect(actions.selectDevice).toHaveBeenCalledWith('dev1'));
  expect(actions.setMaster).toHaveBeenCalledWith(50);
});
