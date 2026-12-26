let mockReduced = false;
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated'),
  __esModule: true,
  default: jest.requireActual('react-native-reanimated').default,
  useReducedMotion: () => mockReduced,
}));

import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';

import { AmbianceTile, type AmbianceTileProps } from '../AmbianceTile';
import { outline } from '../outline';
import { splitName } from '../text';

const base: AmbianceTileProps = { name: 'Forêt', motif: 'foret', count: 14, width: 179, height: 139 };
const show = (props: Partial<AmbianceTileProps> = {}) => render(<AmbianceTile {...base} {...props} />);

beforeEach(() => {
  mockReduced = false;
});

it.each([
  ['rest', '14 morceaux', false],
  ['active', '14 morceaux', true],
  ['paused', 'en pause', true],
  ['fading', 'en fondu…', false],
  ['leaving', '14 morceaux', false],
] as const)('état %s : « %s »', async (state, text, selected) => {
  await show({ state });
  expect(screen.getByText(text)).toBeTruthy();
  const button = screen.getByRole('button', { name: `Forêt, ${text}` });
  expect(button.props.accessibilityState.selected).toBe(selected);
  expect(screen.queryByTestId('fade-trace') !== null).toBe(state === 'fading');
});

it('anime l’égaliseur en lecture, le fige en pause et si les animations sont réduites', async () => {
  const hidden = { includeHiddenElements: true };
  await show({ state: 'active' });
  expect(screen.getByTestId('equalizer-moving', hidden)).toBeTruthy();
  await screen.rerender(<AmbianceTile {...base} state="paused" />);
  expect(screen.getByTestId('equalizer-still', hidden)).toBeTruthy();
  mockReduced = true;
  await screen.rerender(<AmbianceTile {...base} state="active" />);
  expect(screen.getByTestId('equalizer-still', hidden)).toBeTruthy();
});

it('annonce le volume relatif avec un vrai signe moins, et rien à 0', async () => {
  await show({ volume: -5 });
  expect(screen.getByRole('button', { name: 'Forêt, 14 morceaux, volume −5' })).toBeTruthy();
  await screen.rerender(<AmbianceTile {...base} volume={0} />);
  expect(screen.queryByText('0')).toBeNull();
});

it('l’appui long ouvre le volume sans lancer l’ambiance', async () => {
  const onPress = jest.fn();
  const onLongPress = jest.fn();
  const user = userEvent.setup();
  await show({ onPress, onLongPress });
  await user.longPress(screen.getByRole('button'), { duration: 460 });
  expect([onPress.mock.calls.length, onLongPress.mock.calls.length]).toEqual([0, 1]);
  await user.press(screen.getByRole('button'));
  expect([onPress.mock.calls.length, onLongPress.mock.calls.length]).toEqual([1, 1]);
});

it('le volume reste accessible sans appui long', async () => {
  const onLongPress = jest.fn();
  await show({ onLongPress });
  await fireEvent(screen.getByRole('button'), 'accessibilityAction', { nativeEvent: { actionName: 'relativeVolume' } });
  expect(onLongPress).toHaveBeenCalledTimes(1);
});

it('garde les accents entiers', () => {
  expect(splitName('Église')).toEqual(['É', 'glise']);
});

it('calcule la longueur du contour', () => {
  expect(outline(179, 139).length).toBeCloseTo(2 * 170.5 + 2 * 130.5 + 5 * Math.PI, 5);
});
