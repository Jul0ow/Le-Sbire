import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

export type ShortcutHandler = (e: { key: string; preventDefault(): void }) => void;

/** Raccourcis clavier (web seulement) ; ignorés quand le focus est dans un champ de saisie. */
export function useKeyboardShortcuts(handler: ShortcutHandler) {
  const ref = useRef(handler);
  // Dernier gestionnaire, mis à jour après chaque rendu (jamais pendant).
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as { tagName?: string; isContentEditable?: boolean } | null;
      const tag = t?.tagName?.toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}
