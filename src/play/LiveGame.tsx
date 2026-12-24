import { useQueries, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { SYNC_MS, useEngine, type EngineState, type Origin } from '@/audio/engine';
import { keys, useAmbiances, useRepo, useSaveAmbiance } from '@/data/queries';
import type { Ambiance, Board, Tile } from '@/domain/types';
import { clampOffset } from '@/domain/volume';
import type { DeviceKind } from '@/grimoire/DeviceRow';
import { GameView, type GameAmbiance } from '@/grimoire/GameView';
import { motifOf, pictureOf } from '@/grimoire/gravures';
import { describeSpotifyError } from '@/spotify/errors';
import type { Device } from '@/spotify/player';
import { prefs } from '@/spotify/tokenStore';
import { LAST_DEVICE_KEY } from '@/ui/DevicePicker';

import { MASTER_KEY, parseMaster } from './master';

function kindOf(type: string): DeviceKind {
  const t = type.toLowerCase();
  return t === 'smartphone' || t === 'tablet' ? 'phone' : t === 'computer' ? 'computer' : 'salon';
}

/** Appareils Spotify : reprend celui qui joue, sinon le dernier utilisé. */
function useDevices(engine: EngineState) {
  const [devices, setDevices] = useState<Device[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { listDevices, selectDevice, setMaster, deviceId } = engine;

  const refresh = useCallback(async () => {
    try {
      const list = await listDevices();
      setDevices(list);
      setError(null);
      return list;
    } catch (e) {
      setError(describeSpotifyError(e));
      return [];
    }
  }, [listDevices]);

  const choose = useCallback(
    (d: Device) => {
      void prefs.set(LAST_DEVICE_KEY, d.id);
      selectDevice(d.id, d.supportsVolume ? d.volumePercent : null);
    },
    [selectDevice],
  );

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      if (deviceId) {
        await refresh();
        return;
      }
      // Volume général de la dernière séance, si l'appareil n'annonce pas le sien.
      const [master, last] = await Promise.all([prefs.get(MASTER_KEY), prefs.get(LAST_DEVICE_KEY)]);
      if (master !== null) await setMaster(parseMaster(master));
      const list = await refresh();
      const found = list.find((d) => d.isActive) ?? list.find((d) => d.id === last);
      if (found) choose(found);
    })();
  }, [refresh, choose, setMaster, deviceId]);

  return { devices, error, refresh, choose };
}

type LiveGameProps = { board: Board; tiles: Tile[] };

/** L'écran de jeu, branché sur la bibliothèque et sur Spotify. */
export function LiveGame({ board, tiles }: LiveGameProps) {
  const repo = useRepo();
  const qc = useQueryClient();
  const engine = useEngine((s) => s);
  const { sync, setMaster } = engine;
  const { devices, error: deviceError, refresh, choose } = useDevices(engine);
  const save = useSaveAmbiance();
  const data = useAmbiances().data;
  const ambiances = useMemo(() => data ?? [], [data]);

  useEffect(() => {
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void sync();
    }, SYNC_MS);
    return () => clearInterval(id);
  }, [sync]);

  const entries = useQueries({
    queries: ambiances.map((a) => ({ queryKey: keys.entries(a.id), queryFn: () => repo.listEntries(a.id) })),
  });

  const view = (a: Ambiance): GameAmbiance => {
    const motif = motifOf(a);
    const list = entries[ambiances.indexOf(a)]?.data;
    return {
      id: a.id,
      name: a.place,
      nuance: a.nuance || undefined,
      motif,
      ...pictureOf(motif),
      count: list?.filter((e) => e.status === 'kept').length,
      volume: a.volumeOffset,
    };
  };

  const boardItems = tiles.flatMap((t) => {
    const a = ambiances.find((x) => x.id === t.ambianceId);
    // Un libellé choisi pour la tuile dit déjà tout : pas de nuance en plus.
    return a ? [{ ...view(a), key: t.id, ...(t.label ? { name: t.label, nuance: undefined } : {}) }] : [];
  });
  const onBoard = new Set(tiles.map((t) => t.ambianceId));
  const sorted = [...ambiances].sort((a, b) => a.place.localeCompare(b.place) || a.nuance.localeCompare(b.nuance));
  const sections = [
    { title: 'Hors du tableau', items: sorted.filter((a) => !onBoard.has(a.id)).map(view) },
    { title: 'Sur le tableau de la séance', items: sorted.filter((a) => onBoard.has(a.id)).map(view) },
  ].filter((s) => s.items.length > 0);

  const { transition, currentAmbianceId, currentOrigin, deviceId } = engine;
  const current = currentAmbianceId ? { id: currentAmbianceId, origin: currentOrigin } : null;
  const track = entries[ambiances.findIndex((a) => a.id === currentAmbianceId)]?.data?.find(
    (e) => e.trackUri === engine.currentTrackUri,
  );

  /** Relancer ce qui joue déjà ne coupe pas la musique : on reprend, et on allume la tuile. */
  const launch = (id: string, origin: Origin) => {
    if (transition?.to.id === id) return;
    if (transition || id !== currentAmbianceId) return void engine.playAmbiance(id, origin);
    if (origin === 'board') engine.light();
    if (!engine.isPlaying) void engine.togglePause();
  };

  const setRelative = (id: string, value: number) => {
    const volumeOffset = clampOffset(value);
    qc.setQueryData<Ambiance[]>(keys.ambiances, (list) => list?.map((a) => (a.id === id ? { ...a, volumeOffset } : a)));
    void engine.setOffset(id, volumeOffset);
  };

  return (
    <GameView
      title={board.name}
      board={boardItems}
      library={sections}
      game={{
        current: transition ? transition.from : current,
        target: transition?.to ?? null,
        // Pendant un changement d'ambiance, la musique joue ou va jouer.
        playing: engine.isPlaying || transition !== null,
        device: deviceId ? (devices.find((d) => d.id === deviceId)?.name ?? 'Appareil') : null,
      }}
      volume={engine.master}
      track={track && { title: track.name, artist: track.artist }}
      devices={devices.map((d) => ({ id: d.id, name: d.name, kind: kindOf(d.type) }))}
      error={engine.error ?? deviceError ?? (save.isError ? 'Volume relatif non enregistré' : null)}
      onRetry={() => {
        if (engine.error) void engine.retry();
        else if (deviceError) void refresh();
        else save.reset();
      }}
      onLaunch={launch}
      onToggle={() => void engine.togglePause()}
      onNext={() => void engine.next()}
      onVolume={(v) => {
        const master = Math.min(100, Math.max(0, v));
        void prefs.set(MASTER_KEY, String(master));
        void setMaster(master);
      }}
      onRelative={setRelative}
      onRelativeDone={(id) => {
        const a = qc.getQueryData<Ambiance[]>(keys.ambiances)?.find((x) => x.id === id);
        if (a) save.mutate(a);
      }}
      onDevice={(id) => {
        const d = devices.find((x) => x.id === id);
        if (d) choose(d);
      }}
      onOpenDevices={() => void refresh()}
    />
  );
}
