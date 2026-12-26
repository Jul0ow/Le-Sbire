const mockPhone = { step: 6, playing: true, log: [] as (number | string)[] };
jest.mock('../../../modules/phone-volume', () => ({
  phoneVolume: {
    getState: () => ({ step: mockPhone.step, max: 15, fixed: false, playing: mockPhone.playing, bluetooth: 'Enceinte' }),
    setStep: (v: number) => {
      mockPhone.step = v;
      mockPhone.log.push(v);
    },
    nextTrack: () => mockPhone.log.push('suivant'),
  },
}));
jest.mock('expo-keep-awake', () => ({ useKeepAwake: () => {} }));

import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { PhoneFadeTrial } from '../PhoneFadeTrial';

beforeEach(() => {
  jest.useFakeTimers();
  Object.assign(mockPhone, { step: 6, playing: true, log: [] });
});
afterEach(() => jest.useRealTimers());

const press = async (title: string, ms = 0) => {
  await fireEvent.press(screen.getByText(title));
  await act(async () => jest.advanceTimersByTimeAsync(ms));
};

it('descend cran par cran, passe au suivant, remonte au volume de départ', async () => {
  await render(<PhoneFadeTrial />);
  await press('Fondu vers le morceau suivant', 3000);
  expect(mockPhone.log).toEqual([5, 4, 3, 2, 1, 0, 'suivant', 1, 2, 3, 4, 5, 6]);
  expect(screen.getByText(/1 sur 1 en moins de 3 s/)).toBeTruthy();
});

it('ne touche à rien si aucune musique ne joue', async () => {
  mockPhone.playing = false;
  await render(<PhoneFadeTrial />);
  await press('Fondu vers le morceau suivant', 3000);
  expect(mockPhone.log).toEqual([]);
  expect(screen.getByText(/Rien ne joue/)).toBeTruthy();
});

it('rend le volume si on quitte en plein fondu', async () => {
  await render(<PhoneFadeTrial />);
  await press('Fondu vers le morceau suivant', 700);
  await screen.unmount();
  await act(async () => jest.advanceTimersByTimeAsync(3000));
  expect(mockPhone.step).toBe(6);
  expect(mockPhone.log).not.toContain('suivant');
});
