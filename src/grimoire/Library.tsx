import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useGilding } from './AmbianceTile';
import { Frame } from './Frame';
import { Lettrine } from './Lettrine';
import { Parchment } from './Parchment';
import { describe, splitName } from './text';
import { color, radius, size, type } from './theme.generated';
import type { FieldId, MotifId, TileState } from './types';

export type LibraryItem = { id: string; name: string; motif: MotifId; field?: FieldId; nuance?: string; count?: number; state: TileState };

export function LibraryRow({ item, onPress }: { item: LibraryItem; onPress?: () => void }) {
  const { name, motif, field, nuance, count, state } = item;
  const gilding = useGilding(state);
  const on = state !== 'rest' && state !== 'leaving';
  const [initial, rest] = splitName(name);
  const detail =
    state === 'fading' ? 'en fondu…' : state === 'active' ? 'en cours' : state === 'paused' ? 'en pause' : describe(count, nuance);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${detail}`}
      accessibilityState={{ selected: on, disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Lettrine letter={initial} motif={motif} field={field} gilded={gilding} />
      <Text numberOfLines={1} style={[styles.name, on && styles.nameOn]}>
        {rest}
      </Text>
      <Text style={styles.detail}>{detail}</Text>
    </Pressable>
  );
}

type LibraryProps = {
  sections: { title: string; items: LibraryItem[] }[];
  width: number;
  height: number;
  onLaunch: (id: string) => void;
};

export function Library({ sections, width, height, onLaunch }: LibraryProps) {
  return (
    <View accessibilityLabel="Toute la bibliothèque" style={[styles.page, { width, height }]}>
      <Parchment opacity={0.3} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {sections.map(({ title, items }, i) => (
          <View key={title}>
            <Text accessibilityRole="header" style={[styles.section, i > 0 && styles.sectionNext]}>
              {title}
            </Text>
            {items.map((item) => (
              <LibraryRow key={item.id} item={item} onPress={item.count === 0 ? undefined : () => onLaunch(item.id)} />
            ))}
          </View>
        ))}
      </ScrollView>
      <Frame width={width} height={height} tint={color.bronze} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { overflow: 'hidden', borderRadius: radius.tile, backgroundColor: color.page },
  scroll: { position: 'absolute', top: 7, right: 7, bottom: 7, left: 7 },
  content: { paddingTop: 6, paddingHorizontal: 11, paddingBottom: 16 },
  section: { ...type.sectionTitle, marginTop: 6, marginBottom: 2, color: color.amber },
  sectionNext: { marginTop: 20 },
  row: {
    height: size.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.bronzeLine,
  },
  name: { ...type.rowName, flex: 1, minWidth: 0, includeFontPadding: false, color: color.text },
  nameOn: { color: color.amberBright },
  detail: { ...type.detail, color: color.textMuted },
  pressed: { transform: [{ scale: 0.97 }] },
});
