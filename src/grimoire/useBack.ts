import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/** Bouton ou geste « retour » d'Android, tant que `active`. */
export function useBack(active: boolean, onBack: () => void) {
  useEffect(() => {
    if (!active) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onBack();
      return true;
    });
    return () => sub.remove();
  }, [active, onBack]);
}
