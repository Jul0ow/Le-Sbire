import { useIsFocused } from 'expo-router';
import { useEffect, useEffectEvent } from 'react';

import { isDragging } from '../ui/drag';

export type Shortcut = { do: 'file'; slot: number; stay: boolean } | { do: 'discard' | 'toggle' | 'skip' | 'back' | 'close' };

type Key = Pick<KeyboardEvent, 'key' | 'code' | 'shiftKey' | 'ctrlKey' | 'metaKey' | 'altKey'>;

/**
 * `code` est la place de la touche : les chiffres marchent en AZERTY sans Maj, en QWERTY et au pavé.
 * X se lit par `key` : c'est la lettre qui compte.
 */
export function shortcutOf(e: Key): Shortcut | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  if (digit) return { do: 'file', slot: Number(digit[1]), stay: e.shiftKey };
  if (e.key === 'x' || e.key === 'X') return { do: 'discard' };
  if (e.key === ' ') return { do: 'toggle' };
  if (e.key === 'ArrowRight') return { do: 'skip' };
  if (e.key === 'ArrowLeft') return { do: 'back' };
  if (e.key === 'Escape') return { do: 'close' };
  return null;
}

/**
 * Raccourcis de la page tant qu'elle est devant : elle reste montée derrière l'écran de jeu.
 * Ils marchent où que soit le focus, sauf dans un champ ou un menu ouvert.
 * `run` rend false s'il laisse la touche à la page.
 */
export function useShortcuts(run: (s: Shortcut) => boolean) {
  const inFront = useIsFocused();
  const handle = useEffectEvent((e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest?.('[role="menu"], [role="dialog"]')) return;
    const s = shortcutOf(e);
    if (!s || isDragging() || (s.do !== 'close' && target?.closest?.('input, textarea'))) return;
    if (e.repeat && s.do !== 'close') {
      e.preventDefault();
      return;
    }
    if (!run(s)) return;
    // Sinon Espace appuierait aussi sur le bouton au focus, et les flèches feraient défiler.
    e.preventDefault();
    e.stopPropagation();
  });
  useEffect(() => {
    if (!inFront) return;
    const onKey = (e: KeyboardEvent) => handle(e);
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [inFront]);
}
