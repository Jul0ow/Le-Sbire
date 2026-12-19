import { StyleSheet, View } from 'react-native';
import { Tile, type TileProps } from './Tile';
import { spacing } from './theme';

export type TileGridItem = TileProps & { key: string };

/**
 * Grille à 2 colonnes ; une case vide complète la dernière ligne impaire.
 * `fill` : la grille occupe toute la hauteur offerte et les lignes se la partagent
 * (écran de jeu, jamais de défilement).
 */
export function TileGrid({ tiles, fill }: { tiles: TileGridItem[]; fill?: boolean }) {
  const rows: TileGridItem[][] = [];
  for (let i = 0; i < tiles.length; i += 2) rows.push(tiles.slice(i, i + 2));
  return (
    <View style={[styles.grid, fill && styles.fill]}>
      {rows.map((row) => (
        <View key={row[0].key} style={[styles.row, fill && styles.fill]}>
          {row.map(({ key, ...props }) => (
            <Tile key={key} {...props} compact={fill} />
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
  fill: { flex: 1 },
});
