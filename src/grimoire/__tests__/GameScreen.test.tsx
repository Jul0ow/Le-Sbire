jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { GameScreen } from '../GameScreen';
import { START } from '../sample';
import { tileLayout } from '../TileGrid';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function open(props: React.ComponentProps<typeof GameScreen> = {}) {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await render(<GameScreen {...props} />);
  await fireEvent(screen.getByTestId('game-area'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 580 } },
  });
  return user;
}
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const lit = () =>
  screen.getAllByRole('button').filter((b) => b.props.accessibilityState?.selected).map((b) => b.props.accessibilityLabel);

describe('tileLayout', () => {
  it.each([
    [5, 188],
    [6, 188],
    [7, 139],
    [8, 139],
  ])('%i tuiles : hauteur %i, la dernière large si impair', (n, height) => {
    const cells = tileLayout(n, 366, 580);
    expect(cells.every((c) => c.height === height)).toBe(true);
    expect(cells.map((c) => c.width).filter((w) => w === 366)).toHaveLength(n % 2);
    expect(cells[n - 1].top + height).toBe(580);
  });
});

it('touche une tuile : fondu de 2,5 s, puis une seule ambiance en cours', async () => {
  const user = await open();
  await user.press(button(/^Combat/));
  expect(button('Combat, en fondu…, volume +10')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(2500));
  expect(lit()).toEqual(['Combat, 18 morceaux, volume +10']);
  expect(screen.getByText('Morceau 1 de « Combat »')).toBeTruthy();
});

it('appui long : ouvre le volume relatif et ne lance rien', async () => {
  const user = await open();
  await user.longPress(button(/^Combat/), { duration: 460 });
  await user.press(button('Baisser cette ambiance'));
  await user.press(button('Fermer'));
  expect(button('Combat, 18 morceaux, volume +5')).toBeTruthy();
  expect(lit()).toEqual(['Forêt, 14 morceaux']);
});

it('bibliothèque : la lecture change sans allumer de tuile', async () => {
  const user = await open();
  await user.press(button('Toute la bibliothèque'));
  await user.press(button(/^Mer,/));
  await act(async () => jest.advanceTimersByTime(2500));
  expect(button('Mer, en cours')).toBeTruthy();
  await user.press(button('Retour au tableau'));
  await fireEvent(screen.getByTestId('game-area'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 580 } },
  });
  expect(lit()).toEqual([]);
  expect(screen.getByText('Morceau 1 de « Mer »')).toBeTruthy();
});

it('sans appareil : rien ne brille, et choisir un appareil retire l’erreur', async () => {
  const user = await open({ start: { ...START, device: null, playing: false } });
  expect(lit()).toEqual([]);
  expect(screen.getByText(/^Aucun appareil Spotify actif/)).toBeTruthy();
  await user.press(button('Appareil de lecture : Aucun. Changer'));
  await user.press(button(/Téléphone/));
  expect(screen.queryByText(/^Aucun appareil Spotify actif/)).toBeNull();
  expect(button('Forêt, en pause')).toBeTruthy();
});

it('affiche le nombre de tuiles demandé', async () => {
  await open({ tileCount: 5 });
  expect(screen.getAllByRole('button', { name: /morceaux/ })).toHaveLength(5);
});
