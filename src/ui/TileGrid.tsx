import { StyleSheet, View } from 'react-native';
import { Tile, type TileProps } from './Tile';
import { spacing } from './theme';

export type TileGridItem = TileProps & { key: string };

/** Grille à 2 colonnes ; une case vide complète la dernière ligne impaire. */
export function TileGrid({ tiles }: { tiles: TileGridItem[] }) {
  const rows: TileGridItem[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].key} style={styles.row}>
          {row.map(({ key, ...props }) => (
            <Tile key={key} {...props} />
          ))}
          {row.length === 1 ? <View style={styles.spacer} /> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: spacing.sm },
  row: { flexDirection: 'row', gap: spacing.sm },
  spacer: { flex: 1 },
});
