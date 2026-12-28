import type { Ambiance } from '@/domain/types';

import { clearSlot, fillSlot, swapSlots, toPins, toSlots } from '../pins';
import { shortcutOf } from '../shortcuts';

jest.mock('@/data/supabase', () => ({ supabase: {} }));
jest.mock('@/spotify/tokenStore', () => ({ prefs: { get: jest.fn(), set: jest.fn() } }));

const none = { shiftKey: false, ctrlKey: false, metaKey: false, altKey: false };

describe('shortcutOf', () => {
  it.each([
    [{ key: '&', code: 'Digit1' }, { do: 'file', slot: 1, stay: false }],
    [{ key: '1', code: 'Digit1', shiftKey: true }, { do: 'file', slot: 1, stay: true }],
    [{ key: '9', code: 'Numpad9' }, { do: 'file', slot: 9, stay: false }],
    [{ key: 'x', code: 'KeyX' }, { do: 'discard' }],
    [{ key: ' ', code: 'Space' }, { do: 'toggle' }],
    [{ key: 'ArrowRight', code: 'ArrowRight' }, { do: 'skip' }],
    [{ key: 'ArrowLeft', code: 'ArrowLeft' }, { do: 'back' }],
    [{ key: '0', code: 'Digit0' }, null],
    [{ key: 'x', code: 'KeyX', ctrlKey: true }, null],
  ])('%j', (key, expected) => {
    expect(shortcutOf({ ...none, ...key })).toEqual(expected);
  });
});

describe('épingles', () => {
  const list = ['a', 'b', 'c'].map((id) => ({ id }) as Ambiance);
  const slots = toSlots([{ slot: 1, ambianceId: 'a' }, { slot: 9, ambianceId: 'b' }, { slot: 4, ambianceId: 'disparue' }], list);

  it('garde les cases libres à leur place', () => {
    expect(slots.map((s) => s?.id ?? null)).toEqual(['a', null, null, null, null, null, null, null, 'b']);
  });
  it('échange, sans sortir de la grille', () => {
    expect(toPins(swapSlots(slots, 0, 8))).toEqual([{ slot: 1, ambianceId: 'b' }, { slot: 9, ambianceId: 'a' }]);
    expect(swapSlots(slots, 8, 9)).toBe(slots);
  });
  it('épingle dans la première case libre, et pas quand tout est plein', () => {
    expect(fillSlot(slots, list[2])[1]?.id).toBe('c');
    const full = Array.from({ length: 9 }, () => list[0]);
    expect(fillSlot(full, list[2])).toBe(full);
    expect(clearSlot(full, 3)[3]).toBeNull();
  });
});
