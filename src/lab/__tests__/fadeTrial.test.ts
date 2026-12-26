import { runFade, summarize, volumeEcho, type TrialDeps } from '../fadeTrial';

/** Appareil simulé, avec une horloge qui n'avance que par les attentes et les réponses. */
function device({ latency = 50, obeys = true, failAt = 0 } = {}) {
  let clock = 0;
  let volume = 60;
  const log: (number | 'morceau')[] = [];
  const deps: TrialDeps = {
    now: () => clock,
    sleep: async (ms) => void (clock += ms),
    setVolume: async (p) => {
      clock += latency;
      log.push(p);
      if (log.length === failAt) throw new Error('refus');
      if (obeys) volume = p;
    },
    readVolume: async () => volume,
    switchTrack: async () => {
      clock += latency;
      log.push('morceau');
    },
    cancelled: () => false,
  };
  return { deps, log, volume: () => volume };
}

it('descend à 0, change de morceau, remonte, dans les temps', async () => {
  const d = device();
  const r = await runFade(60, 10, d.deps);
  expect(d.log).toEqual([48, 36, 24, 12, 0, 'morceau', 12, 24, 36, 48, 60]);
  expect(r.totalMs).toBeLessThan(3000);
  expect(r.skipped).toBe(0);
});

it('un appareil lent saute des paliers mais finit toujours à 0 puis au volume de départ', async () => {
  const d = device({ latency: 400 });
  const r = await runFade(60, 16, d.deps);
  expect(r.skipped).toBeGreaterThan(0);
  expect(d.log[d.log.indexOf('morceau') - 1]).toBe(0);
  expect(d.log.at(-1)).toBe(60);
});

it('un refus rend le volume de départ', async () => {
  const d = device({ failAt: 3 });
  await expect(runFade(60, 10, d.deps)).rejects.toThrow('refus');
  expect(d.volume()).toBe(60);
});

it('attend un volume annoncé en retard, puis rend le volume de départ', async () => {
  const d = device();
  const late: TrialDeps = { ...d.deps, readVolume: async () => (d.deps.now() < 3000 ? 60 : d.volume()) };
  expect(await volumeEcho(60, late)).toBeGreaterThan(2000);
  expect(d.volume()).toBe(60);
});

it('abandonne si le volume annoncé ne change jamais', async () => {
  expect(await volumeEcho(60, device({ obeys: false }).deps)).toBeNull();
});

it('résume une série', () => {
  const r = { totalMs: 2600, switchMs: 120, delays: [40, 60, 90], skipped: 0 };
  expect(summarize(10, [r, { ...r, totalMs: 3200 }])).toContain('1 sur 2 en moins de 3 s (le plus long : 3,2 s)');
});
