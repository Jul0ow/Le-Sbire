import { spotifyFetch } from "./client";

export type Device = {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  volumePercent: number | null;
  supportsVolume: boolean;
};

export type PlaybackState = {
  deviceId: string;
  volumePercent: number | null;
  isPlaying: boolean;
  trackUri: string | null;
  trackName?: string;
  /** Morceau demandé, quand Spotify en joue une autre édition, disponible dans le pays du compte. */
  linkedFrom?: string;
  progressMs: number;
  durationMs: number;
};

type ApiDevice = {
  id: string | null;
  name: string;
  type: string;
  is_active: boolean;
  volume_percent: number | null;
  supports_volume: boolean;
};

type ApiState = {
  device: { id: string; volume_percent: number | null };
  is_playing: boolean;
  progress_ms?: number | null;
  item?: { uri: string; name?: string; duration_ms: number; linked_from?: { uri?: string } } | null;
};

const dev = (id: string) => encodeURIComponent(id);

export async function getDevices(): Promise<Device[]> {
  const body = await spotifyFetch<{ devices: ApiDevice[] }>(
    "/me/player/devices",
  );
  return (body?.devices ?? [])
    .filter((d): d is ApiDevice & { id: string } => d.id != null)
    .map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      isActive: d.is_active,
      volumePercent: d.volume_percent ?? null,
      supportsVolume: d.supports_volume,
    }));
}

export async function getState(): Promise<PlaybackState | null> {
  const s = await spotifyFetch<ApiState>("/me/player");
  if (!s) return null;
  return {
    deviceId: s.device.id,
    volumePercent: s.device.volume_percent ?? null,
    isPlaying: s.is_playing,
    trackUri: s.item?.uri ?? null,
    trackName: s.item?.name,
    linkedFrom: s.item?.linked_from?.uri,
    progressMs: s.progress_ms ?? 0,
    durationMs: s.item?.duration_ms ?? 0,
  };
}

export async function play(opts: {
  deviceId: string;
  uris: string[];
  positionMs?: number;
}): Promise<void> {
  await spotifyFetch(`/me/player/play?device_id=${dev(opts.deviceId)}`, {
    method: "PUT",
    body: JSON.stringify({
      uris: opts.uris,
      position_ms: opts.positionMs ?? 0,
    }),
  });
}

export async function pause(deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/pause?device_id=${dev(deviceId)}`, {
    method: "PUT",
  });
}

export async function resume(deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/play?device_id=${dev(deviceId)}`, {
    method: "PUT",
  });
}

export async function next(deviceId: string): Promise<void> {
  await spotifyFetch(`/me/player/next?device_id=${dev(deviceId)}`, {
    method: "POST",
  });
}

export async function setVolume(
  deviceId: string,
  percent: number,
): Promise<void> {
  const v = Math.round(Math.min(100, Math.max(0, percent)));
  await spotifyFetch(
    `/me/player/volume?volume_percent=${v}&device_id=${dev(deviceId)}`,
    { method: "PUT" },
  );
}

export async function seek(deviceId: string, ms: number): Promise<void> {
  const p = Math.max(0, Math.round(ms));
  await spotifyFetch(
    `/me/player/seek?position_ms=${p}&device_id=${dev(deviceId)}`,
    { method: "PUT" },
  );
}

/** Déplace la lecture en cours vers un autre appareil. */
export async function transfer(deviceId: string): Promise<void> {
  await spotifyFetch("/me/player", {
    method: "PUT",
    body: JSON.stringify({ device_ids: [deviceId], play: true }),
  });
}
