import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { Platform, StyleSheet, Text, View } from 'react-native';

import { useActiveBoard } from '@/data/queries';
import { LiveGame } from '@/play/LiveGame';
import { Btn } from '@/prep/ui/Btn';
import { ink, txt } from '@/prep/ui/kit';
import { SoberPage } from '@/ui/SoberPage';

export default function Play() {
  useKeepAwake();
  const router = useRouter();
  const active = useActiveBoard();
  const onPc = Platform.OS === 'web';

  if (active.data) return <LiveGame key={active.data.board.id} board={active.data.board} tiles={active.data.tiles} />;
  if (active.isLoading) return <View style={styles.wait} />;

  const again = (
    <Btn
      kind="primary"
      title={active.isFetching ? 'Je regarde…' : active.isError ? 'Réessayer' : 'Regarder à nouveau'}
      disabled={active.isFetching}
      onPress={() => void active.refetch()}
      style={styles.button}
    />
  );
  if (active.isError) {
    return (
      <SoberPage title="Tableau introuvable">
        <Text style={txt.muted}>Ta bibliothèque ne répond pas. Vérifie ta connexion internet.</Text>
        {again}
      </SoberPage>
    );
  }
  return (
    <SoberPage title="Aucun tableau actif">
      <Text style={txt.muted}>
        {onPc ? 'Active un tableau pour jouer avec.' : 'Sur ton PC, ouvre Tableaux et active celui de ta séance.'}
      </Text>
      {onPc ? (
        <Btn kind="primary" title="Ouvrir Tableaux" onPress={() => router.push('/prep/boards')} style={styles.button} />
      ) : (
        again
      )}
    </SoberPage>
  );
}

const styles = StyleSheet.create({
  wait: { flex: 1, backgroundColor: ink.page },
  button: { height: 48 },
});
