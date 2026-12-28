import { StyleSheet, Text, View } from 'react-native';

import { Chip } from './Chip';
import { txt } from './kit';

type Props = { text: string | null; action?: string; onPress: () => void };

/** Dernier geste et « Annuler ». Reste monté : un lecteur d'écran n'annonce que les changements. */
export function UndoBar({ text, action = 'Annuler', onPress }: Props) {
  return (
    <View aria-live="polite" style={styles.bar}>
      {text ? (
        <>
          <Text style={[txt.note, styles.text]}>{text}</Text>
          <Chip title={action} onPress={onPress} />
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  text: { flexShrink: 1 },
});
