import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { Text } from 'react-native';

import { useActiveBoard } from '@/data/queries';
import { LiveGame } from '@/play/LiveGame';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';
import { colors } from '@/ui/theme';

export default function Play() {
  useKeepAwake();
  const router = useRouter();
  const active = useActiveBoard();

  if (active.data) return <LiveGame board={active.data.board} tiles={active.data.tiles} />;
  if (active.isLoading) return <ScreenShell />;
  return (
    <ScreenShell>
      <Text style={{ color: colors.textMuted, fontSize: 16 }}>Aucun tableau actif — prépare une séance</Text>
      <Button title="Tableaux" variant="primary" onPress={() => router.push('/prep/boards')} />
    </ScreenShell>
  );
}
