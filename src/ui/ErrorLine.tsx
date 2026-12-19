import { StyleSheet, Text, View } from 'react-native';
import { Button } from './Button';
import { colors, spacing } from './theme';

type Props = { message: string | null; onRetry(): void; onChooseDevice?(): void };

export const NO_DEVICE_ERROR = 'Aucun appareil Spotify actif';

// Une seule ligne discrète : jamais bloquante, la musique reste pilotable.
export function ErrorLine({ message, onRetry, onChooseDevice }: Props) {
  if (!message) return null;
  return (
    <View style={styles.row}>
      <Text style={styles.text} numberOfLines={1}>
        {message}
      </Text>
      {message === NO_DEVICE_ERROR && onChooseDevice ? (
        <Button title="Choisir un appareil" onPress={onChooseDevice} />
      ) : null}
      <Button title="Réessayer" onPress={onRetry} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { color: colors.danger, flex: 1, fontSize: 14 },
});
