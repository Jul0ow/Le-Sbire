import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue } from 'react-native-reanimated';

import { AmbianceTile } from './AmbianceTile';
import { Lettrine } from './Lettrine';
import { BOARD, OFF_BOARD } from './sample';
import { color, type } from './theme.generated';

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.sample}>
      {children}
      <Text style={styles.label}>{label}</Text>
    </View>
  );
}

/** Tous les états côte à côte, pour vérifier le rendu sur un vrai téléphone. */
export function StatesGallery() {
  const insets = useSafeAreaInsets();
  const plain = useSharedValue(0);
  const half = useSharedValue(0.6);
  const gold = useSharedValue(1);
  const [combat, foret, , mer, ville, taverne] = BOARD;
  const box = { width: 162, height: 132 };
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
      <Sample label="au repos"><AmbianceTile {...ville} {...box} /></Sample>
      <Sample label="en cours"><AmbianceTile {...foret} {...box} state="active" /></Sample>
      <Sample label="en pause"><AmbianceTile {...foret} {...box} state="paused" /></Sample>
      <Sample label="en fondu"><AmbianceTile {...combat} {...box} state="fading" /></Sample>
      <Sample label="sortante"><AmbianceTile {...foret} {...box} state="leaving" /></Sample>
      <Sample label="volume réglé"><AmbianceTile {...mer} {...box} volume={-5} /></Sample>
      <Sample label="sans gravure"><AmbianceTile {...taverne} {...box} image={undefined} /></Sample>
      <Sample label="nom long"><AmbianceTile {...OFF_BOARD[0]} {...box} /></Sample>
      {[...BOARD, OFF_BOARD[2]].map((a) => (
        <Sample key={a.id} label={a.motif}>
          <View style={styles.trio}>
            {[plain, half, gold].map((g, i) => (
              <Lettrine key={i} letter={a.name[0]} motif={a.motif} field={a.field} gilded={g} />
            ))}
          </View>
        </Sample>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.leather },
  content: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, paddingHorizontal: 12, paddingBottom: 48 },
  sample: { gap: 6, width: 162 },
  label: { ...type.detail, color: color.textMuted },
  trio: { flexDirection: 'row', gap: 8 },
});
