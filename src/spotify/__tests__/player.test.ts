jest.mock('../client', () => ({ spotifyFetch: jest.fn() }));

import { spotifyFetch } from '../client';
import * as player from '../player';

const f = spotifyFetch as jest.Mock;
beforeEach(() => {
  f.mockReset();
  f.mockResolvedValue(null);
});

describe('player', () => {
  it('play sends PUT /me/player/play?device_id=… with {uris, position_ms}', async () => {
    await player.play({ deviceId: 'd 1', uris: ['spotify:track:a'], positionMs: 1500 });
    const [path, init] = f.mock.calls[0];
    expect(path).toBe('/me/player/play?device_id=d%201');
    expect(init.method).toBe('PUT');
    expect(JSON.parse(init.body)).toEqual({ uris: ['spotify:track:a'], position_ms: 1500 });
  });

  it('play defaults position_ms to 0', async () => {
    await player.play({ deviceId: 'd', uris: ['u'] });
    expect(JSON.parse(f.mock.calls[0][1].body)).toEqual({ uris: ['u'], position_ms: 0 });
  });

  it('resume has no body; pause and next use right verbs', async () => {
    await player.resume('d');
    await player.pause('d');
    await player.next('d');
    expect(f.mock.calls[0]).toEqual(['/me/player/play?device_id=d', { method: 'PUT' }]);
    expect(f.mock.calls[1]).toEqual(['/me/player/pause?device_id=d', { method: 'PUT' }]);
    expect(f.mock.calls[2]).toEqual(['/me/player/next?device_id=d', { method: 'POST' }]);
  });

  it('setVolume clamps to 0..100 and rounds', async () => {
    await player.setVolume('d', 150);
    await player.setVolume('d', -5);
    await player.setVolume('d', 42.6);
    expect(f.mock.calls.map((c) => c[0])).toEqual([
      '/me/player/volume?volume_percent=100&device_id=d',
      '/me/player/volume?volume_percent=0&device_id=d',
      '/me/player/volume?volume_percent=43&device_id=d',
    ]);
  });

  it('seek rounds and floors at 0', async () => {
    await player.seek('d', 1234.7);
    await player.seek('d', -10);
    expect(f.mock.calls[0][0]).toBe('/me/player/seek?position_ms=1235&device_id=d');
    expect(f.mock.calls[1][0]).toBe('/me/player/seek?position_ms=0&device_id=d');
  });

  it('getDevices maps supports_volume and volume_percent', async () => {
    f.mockResolvedValue({
      devices: [
        { id: 'a', name: 'Phone', type: 'Smartphone', is_active: true, volume_percent: 40, supports_volume: true },
        { id: 'b', name: 'TV', type: 'TV', is_active: false, volume_percent: null, supports_volume: false },
      ],
    });
    expect(await player.getDevices()).toEqual([
      { id: 'a', name: 'Phone', type: 'Smartphone', isActive: true, volumePercent: 40, supportsVolume: true },
      { id: 'b', name: 'TV', type: 'TV', isActive: false, volumePercent: null, supportsVolume: false },
    ]);
  });

  it('getDevices drops devices whose id is null', async () => {
    f.mockResolvedValue({
      devices: [
        { id: null, name: 'Ghost', type: 'Speaker', is_active: false, volume_percent: null, supports_volume: false },
        { id: 'a', name: 'Phone', type: 'Smartphone', is_active: true, volume_percent: 40, supports_volume: true },
      ],
    });
    expect((await player.getDevices()).map((d) => d.id)).toEqual(['a']);
  });

  it('getState returns null on 204 and maps fields otherwise', async () => {
    expect(await player.getState()).toBeNull();
    f.mockResolvedValue({
      device: { id: 'a', volume_percent: 30 },
      is_playing: true,
      progress_ms: 500,
      item: { uri: 'spotify:track:x', duration_ms: 9000 },
    });
    expect(await player.getState()).toEqual({
      deviceId: 'a',
      volumePercent: 30,
      isPlaying: true,
      trackUri: 'spotify:track:x',
      progressMs: 500,
      durationMs: 9000,
    });
  });
});
