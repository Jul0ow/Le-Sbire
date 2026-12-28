const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@/grimoire/useGrimoireFonts', () => ({ useGrimoireFonts: () => true }));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: jest.fn() }));
jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/tokenStore', () => ({
  prefs: { get: jest.fn().mockResolvedValue(null), set: jest.fn().mockResolvedValue(undefined) },
}));

import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { createStore } from 'zustand/vanilla';
import { SpotifyError } from '@/spotify/client';
import { EngineProvider, type EngineState, type EngineStore } from '@/audio/engine';
import { createMemoryRepo } from '@/data/memoryRepo';
import { renderWithProviders } from '@/test-utils/renderWithProviders';
import Play from '../../../app/play/index';

function mockEngine(patch: Partial<EngineState> = {}) {
  const actions = {
    listDevices: jest.fn().mockResolvedValue([
      { id: 'dev1', name: 'Salon', type: 'Speaker', isActive: true, volumePercent: 35, supportsVolume: true },
      { id: 'dev2', name: 'HD1910', type: 'Smartphone', isActive: false, volumePercent: 27, supportsVolume: true },
    ]),
    light: jest.fn(),
    setOffset: jest.fn().mockResolvedValue(undefined),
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
    currentOrigin: 'board',
    transition: null,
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
  const { queryClient } = await renderWithProviders(
    <EngineProvider engine={engine}>
      <Play />
    </EngineProvider>,
    { repo },
  );
  await waitFor(() => screen.getByTestId('game-area'));
  await fireEvent(screen.getByTestId('game-area'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 580 } } });
  await screen.findByLabelText(/^Forêt, N4 · 1 morceau/);
  return { ids, actions, engine, repo, queryClient };
}

const tile = (n: number) => screen.getByLabelText(new RegExp(`^Forêt, .*N${n}|^Forêt, (en fondu|en pause)`));
const lit = () =>
  screen.getAllByRole('button').filter((b) => b.props.accessibilityState?.selected).map((b) => b.props.accessibilityLabel);

test('le tableau actif donne le titre et les tuiles, avec la gravure du lieu', async () => {
  await setup();
  expect(screen.getByText('Tab')).toBeTruthy();
  expect(screen.getAllByLabelText(/^Forêt, N\d · 1 morceau/)).toHaveLength(5);
});

test('toucher une tuile lance son ambiance', async () => {
  const { ids, actions } = await setup();
  await fireEvent.press(tile(2));
  expect(actions.playAmbiance).toHaveBeenCalledWith(ids[2], 'board');
});

test('fondu puis lecture : une seule tuile allumée', async () => {
  const { ids, engine } = await setup({ isPlaying: true });
  const to = { id: ids[1], origin: 'board' as const };
  await act(async () => engine.setState({ transition: { from: null, to } }));
  expect(screen.getByLabelText('Forêt, en fondu…')).toBeTruthy();
  await act(async () => engine.setState({ transition: null, currentAmbianceId: ids[1] }));
  expect(lit()).toEqual(['Forêt, N1 · 1 morceau']);
  expect(screen.getByText('Titre1')).toBeTruthy();
});

test('une ambiance lancée de la bibliothèque n’allume aucune tuile ; toucher sa tuile l’allume', async () => {
  const { ids, engine, actions } = await setup({ isPlaying: true });
  await act(async () => engine.setState({ currentAmbianceId: ids[1], currentOrigin: 'library' }));
  expect(lit()).toEqual([]);
  await fireEvent.press(tile(1));
  expect(actions.light).toHaveBeenCalled();
  expect(actions.playAmbiance).not.toHaveBeenCalled();
});

test('bibliothèque : lance avec sa propre origine', async () => {
  const { ids, actions } = await setup();
  await fireEvent.press(screen.getByRole('button', { name: 'Toute la bibliothèque' }));
  await fireEvent.press(await screen.findByLabelText(/^Forêt, N3/));
  expect(actions.playAmbiance).toHaveBeenCalledWith(ids[3], 'library');
});

test('une ambiance vide est inerte', async () => {
  const { actions } = await setup({}, true);
  await fireEvent.press(screen.getByLabelText('Forêt, N0 · vide'));
  expect(actions.playAmbiance).not.toHaveBeenCalled();
});

test('l’erreur s’affiche, la toucher réessaie', async () => {
  const { actions } = await setup({ error: 'Quota Spotify dépassé' });
  await fireEvent.press(await screen.findByText(/Quota Spotify dépassé/));
  expect(actions.retry).toHaveBeenCalled();
});

test('reprend l’appareil actif avec son volume', async () => {
  const { actions } = await setup({ deviceId: null });
  await waitFor(() => expect(actions.selectDevice).toHaveBeenCalledWith('dev1', 35));
});

test('changer d’appareil', async () => {
  const { actions } = await setup();
  await fireEvent.press(await screen.findByLabelText('Appareil de lecture : Salon. Changer'));
  await fireEvent.press(await screen.findByText('HD1910'));
  expect(actions.selectDevice).toHaveBeenCalledWith('dev2', 27);
});

test('appui long : volume relatif entendu tout de suite, enregistré à la fermeture', async () => {
  const { ids, actions, repo } = await setup();
  await fireEvent(tile(0), 'longPress');
  await fireEvent.press(screen.getByLabelText('Monter cette ambiance'));
  expect(actions.setOffset).toHaveBeenCalledWith(ids[0], 5);
  expect((await repo.listAmbiances())[0].volumeOffset).toBe(0);
  await fireEvent.press(screen.getByLabelText('Fermer'));
  await waitFor(async () => expect((await repo.listAmbiances())[0].volumeOffset).toBe(5));
});

test('une relecture pendant le réglage, au retour dans l’app, ne perd pas le volume relatif', async () => {
  const { repo, queryClient } = await setup();
  await fireEvent(tile(0), 'longPress');
  await fireEvent.press(screen.getByLabelText('Monter cette ambiance'));
  await act(async () => queryClient.refetchQueries());
  await fireEvent.press(screen.getByLabelText('Monter cette ambiance'));
  await fireEvent.press(screen.getByLabelText('Fermer'));
  await waitFor(async () => expect((await repo.listAmbiances())[0].volumeOffset).toBe(10));
});

test('fermer la feuille sans rien changer n’enregistre rien', async () => {
  const { repo } = await setup();
  const writes = [jest.spyOn(repo, 'patchAmbiance'), jest.spyOn(repo, 'saveAmbiance')];
  await fireEvent(tile(0), 'longPress');
  await fireEvent.press(screen.getByLabelText('Fermer'));
  writes.forEach((w) => expect(w).not.toHaveBeenCalled());
});

test('le volume relatif n’écrase pas un renommage fait sur le PC', async () => {
  const { ids, repo } = await setup();
  const a = (await repo.listAmbiances())[0];
  await repo.saveAmbiance({ ...a, place: 'Forêt noire' });
  await fireEvent(tile(0), 'longPress');
  await fireEvent.press(screen.getByLabelText('Monter cette ambiance'));
  await fireEvent.press(screen.getByLabelText('Fermer'));
  await waitFor(async () =>
    expect((await repo.listAmbiances())[0]).toMatchObject({ id: ids[0], place: 'Forêt noire', volumeOffset: 5 }),
  );
});

test('un volume relatif non enregistré est renvoyé quand on touche l’erreur', async () => {
  const { repo } = await setup();
  jest.spyOn(repo, 'patchAmbiance').mockRejectedValueOnce(new Error('réseau'));
  await fireEvent(tile(0), 'longPress');
  await fireEvent.press(screen.getByLabelText('Monter cette ambiance'));
  await fireEvent.press(screen.getByLabelText('Fermer'));
  await fireEvent.press(await screen.findByText(/Volume relatif non enregistré/));
  await waitFor(async () => expect((await repo.listAmbiances())[0].volumeOffset).toBe(5));
  await waitFor(() => expect(screen.queryByText(/Volume relatif non enregistré/)).toBeNull());
});

test('sans réseau à l’ouverture, dit la vraie cause plutôt que « aucun appareil »', async () => {
  const listDevices = jest.fn().mockRejectedValue(new SpotifyError('x', 0, 'network'));
  await setup({ deviceId: null, listDevices });
  await fireEvent.press(await screen.findByText(/Connexion perdue — touche pour réessayer/));
  expect(screen.queryByText(/Aucun appareil Spotify actif/)).toBeNull();
  expect(listDevices).toHaveBeenCalledTimes(2);
});

test('bibliothèque : une ambiance vide est inerte', async () => {
  const { actions } = await setup({}, true);
  await fireEvent.press(screen.getByRole('button', { name: 'Toute la bibliothèque' }));
  await fireEvent.press(await screen.findByLabelText('Forêt, N0 · vide'));
  expect(actions.playAmbiance).not.toHaveBeenCalled();
});

test('la première ambiance lancée date le tableau, une seule fois', async () => {
  const { repo } = await setup();
  const played = jest.spyOn(repo, 'markPlayed').mockRejectedValue(new Error('réseau'));
  await fireEvent.press(tile(0));
  await fireEvent.press(tile(2));
  expect(played).toHaveBeenCalledTimes(1);
});

test('sans tableau actif, dit quoi faire et relit à la demande', async () => {
  const repo = createMemoryRepo();
  await renderWithProviders(<Play />, { repo });
  await screen.findByText('Aucun tableau actif');
  const read = jest.spyOn(repo, 'getActiveBoard');
  await fireEvent.press(screen.getByRole('button', { name: 'Regarder à nouveau' }));
  expect(read).toHaveBeenCalledTimes(1);
});

test('bibliothèque injoignable : ne prétend pas qu’il n’y a aucun tableau', async () => {
  const repo = createMemoryRepo();
  jest.spyOn(repo, 'getActiveBoard').mockRejectedValue(new Error('réseau'));
  await renderWithProviders(<Play />, { repo });
  await screen.findByText('Tableau introuvable');
  expect(screen.queryByText('Aucun tableau actif')).toBeNull();
});
