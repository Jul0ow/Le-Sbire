import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, spacing } from './theme';

export function SpotifyAttribution() {
  return (
    <View style={styles.row}>
      <MaterialCommunityIcons name="spotify" size={20} color={colors.accent} />
      <Text style={styles.text}>Contenu fourni par Spotify</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { color: colors.textMuted, fontSize: 13 },
});
