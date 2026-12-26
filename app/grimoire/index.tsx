import { useKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams } from 'expo-router';

import { GameScreen } from '@/grimoire/GameScreen';

/** Démo sur données d'exemple. `?n=5` à `?n=8` change le nombre de tuiles. */
export default function GrimoireDemo() {
  useKeepAwake();
  const n = Number(useLocalSearchParams<{ n?: string }>().n);
  return <GameScreen key={n} tileCount={n >= 5 && n <= 8 ? n : 8} />;
}
