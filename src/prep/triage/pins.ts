import { useEffect, useRef } from 'react';

import { usePins, useSavePins } from '@/data/queries';
import type { Ambiance, Pin } from '@/domain/types';
import { prefs } from '@/spotify/tokenStore';

import { groupByPlace } from '../shared/names';

export const SLOTS = 9;
/** Épingles de l'ancienne version, gardées dans le navigateur. */
const OLD_KEY = 'pinnedAmbiances';
/** Ce navigateur a déjà vu des épingles : une liste vide est alors un choix. */
const SEEDED_KEY = 'pinsSeeded';

/** Une case par touche, 1 en premier ; null si elle est libre. */
export type Slots = (Ambiance | null)[];

export const toSlots = (pins: Pin[], ambiances: Ambiance[]): Slots =>
  Array.from({ length: SLOTS }, (_, i) => {
    const pin = pins.find((p) => p.slot === i + 1);
    return ambiances.find((a) => a.id === pin?.ambianceId) ?? null;
  });

export const toPins = (slots: Slots): Pin[] => slots.flatMap((a, i) => (a ? [{ slot: i + 1, ambianceId: a.id }] : []));

export function swapSlots(slots: Slots, i: number, j: number): Slots {
  if (j < 0 || j >= SLOTS || i === j) return slots;
  const next = [...slots];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

export const clearSlot = (slots: Slots, i: number): Slots => slots.map((a, k) => (k === i ? null : a));

/** Prend la première case libre. */
export function fillSlot(slots: Slots, ambiance: Ambiance): Slots {
  const free = slots.indexOf(null);
  return free < 0 ? slots : slots.map((a, k) => (k === free ? ambiance : a));
}

/** Premières épingles : celles de l'ancienne version, sinon les neuf premières ambiances. */
async function firstSlots(ambiances: Ambiance[]): Promise<Slots> {
  let old: unknown = null;
  try {
    old = JSON.parse((await prefs.get(OLD_KEY)) ?? 'null');
  } catch {
    // Réglage illisible : on s'en passe.
  }
  const kept = Array.isArray(old) ? old.flatMap((id) => ambiances.find((a) => a.id === id) ?? []) : [];
  const list = kept.length ? kept : groupByPlace(ambiances).flatMap((g) => g.items);
  return Array.from({ length: SLOTS }, (_, i) => list[i] ?? null);
}

export function useSlots(ambiances: Ambiance[] | undefined) {
  const query = usePins();
  const save = useSavePins();
  const seeded = useRef(false);
  const { mutate } = save;

  // Jamais épinglé : on remplit une fois, et on enregistre pour que les touches ne bougent plus ensuite.
  useEffect(() => {
    if (seeded.current || !query.data || !ambiances) return;
    if (query.data.length) {
      seeded.current = true;
      void prefs.set(SEEDED_KEY, '1');
      return;
    }
    if (!ambiances.length) return;
    seeded.current = true;
    void prefs.get(SEEDED_KEY).then(async (done) => {
      if (!done) mutate(toPins(await firstSlots(ambiances)));
    });
  }, [query.data, ambiances, mutate]);

  return {
    query,
    save,
    slots: toSlots(query.data ?? [], ambiances ?? []),
    setSlots: (slots: Slots) => mutate(toPins(slots)),
  };
}
