import { useRouter } from 'expo-router';

import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';

/** Entrée de la démo, accessible sans compte. */
export default function GrimoireMenu() {
  const router = useRouter();
  return (
    <ScreenShell title="Démo Grimoire">
      {[5, 6, 7, 8].map((n) => (
        <Button key={n} title={`Tableau de ${n} ambiances`} onPress={() => router.push(`/grimoire?n=${n}`)} />
      ))}
      <Button title="Atelier : le socle de Préparer" onPress={() => router.push('/grimoire/atelier' as never)} />
      <Button title="Tous les états" onPress={() => router.push('/grimoire/etats')} />
      <Button title="Essai du fondu en Bluetooth" onPress={() => router.push('/grimoire/bluetooth')} />
    </ScreenShell>
  );
}
