import type { Device, PlaybackState } from '../../spotify/player';
import { withPhoneVolume } from '../phoneControl';

const device = (patch: Partial<Device>): Device => ({
  id: 'tel', name: 'HD1910', type: 'Smartphone', isActive: true, volumePercent: 100, supportsVolume: false, ...patch,
});
const pc = device({ id: 'pc', name: 'PC', type: 'Computer', supportsVolume: true, volumePercent: 40 });

function setup(names = ['HD1910'], playing = false) {
  const phone = {
    step: 8,
    getState: () => ({ step: phone.step, max: 30, fixed: false, playing, bluetooth: null, names }),
    setStep: jest.fn((s: number) => void (phone.step = s)),
    fadeTo: jest.fn(async (s: number) => {
      phone.step = s;
      return true;
    }),
    cancelFade: jest.fn(),
    nextTrack: jest.fn(),
  };
  const state = { deviceId: 'tel', volumePercent: 100, isPlaying: true } as PlaybackState;
  const spotify = {
    getDevices: jest.fn(async () => [device({}), pc]),
    getState: jest.fn(async () => state),
    setVolume: jest.fn(async () => {}),
    play: jest.fn(), pause: jest.fn(), resume: jest.fn(), next: jest.fn(), transfer: jest.fn(),
  };
  return { phone, spotify, ...withPhoneVolume(spotify, phone) };
}

it('annonce le vrai volume du téléphone, jamais le 100 de Spotify', async () => {
  const t = setup();
  expect((await t.player.getState())?.volumePercent).toBe(27);
  expect((await t.player.getDevices())[0]).toMatchObject({ volumePercent: 27, supportsVolume: true });
  expect((await t.player.getDevices())[1]).toEqual(pc);
});

it('règle le volume d’Android pour ce téléphone, celui de Spotify ailleurs', async () => {
  const t = setup();
  await t.player.setVolume('tel', 50);
  expect(t.phone.step).toBe(15);
  expect(t.spotify.setVolume).not.toHaveBeenCalled();
  await t.player.setVolume('pc', 50);
  expect(t.spotify.setVolume).toHaveBeenCalledWith('pc', 50);
});

it('rend le pourcentage demandé, sans dérive due aux crans', async () => {
  const t = setup();
  await t.player.setVolume('tel', 55);
  expect((await t.player.getState())?.volumePercent).toBe(55);
  t.phone.step = 20; // boutons du téléphone
  expect((await t.player.getState())?.volumePercent).toBe(67);
});

it('un volume non nul reste audible', async () => {
  const t = setup();
  await t.player.setVolume('tel', 1);
  expect(t.phone.step).toBe(1);
});

it('laisse Android faire le fondu, et le coupe si on change d’avis', async () => {
  const t = setup();
  const setVolume = jest.fn(async () => {});
  const deps = { setVolume, sleep: async () => {} };
  expect(await t.fade(27, 0, deps, { deviceId: 'tel' })).toBe('done');
  expect(t.phone.fadeTo).toHaveBeenCalledWith(0, 1250);
  expect(setVolume).toHaveBeenCalledTimes(1);

  const ctl = new AbortController();
  t.phone.fadeTo.mockImplementationOnce(async () => {
    ctl.abort();
    return false;
  });
  expect(await t.fade(0, 50, deps, { deviceId: 'tel', signal: ctl.signal })).toBe('aborted');
  expect(t.phone.cancelFade).toHaveBeenCalled();
});

it('un autre téléphone, silencieux ici, n’est pas confondu avec celui-ci', async () => {
  const t = setup(['Pixel']);
  await t.player.setVolume('tel', 50);
  expect(t.phone.setStep).not.toHaveBeenCalled();
  expect(t.spotify.setVolume).toHaveBeenCalled();
});

it('sans module Android, tout passe par Spotify', async () => {
  const { spotify } = setup();
  const web = withPhoneVolume(spotify, null);
  expect((await web.player.getState())?.volumePercent).toBe(100);
  expect(spotify.getDevices).not.toHaveBeenCalled();
});
