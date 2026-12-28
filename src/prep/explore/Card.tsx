import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Cover } from '../shared/Cover';
import { css, font, ink, isHovered, RADIUS, txt } from '../ui/kit';

export type CardProps = { name: string; image?: string | null; sub?: string; goal?: string; selected: boolean; onPress: () => void };

export function Card({ name, image, sub, goal, selected, onPress }: CardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[name, sub, goal].filter(Boolean).join(', ')}
      aria-pressed={selected}
      onPress={onPress}
      style={(s) => [styles.card, (isHovered(s) || selected) && styles.lit, selected && styles.on]}
    >
      <Cover url={image} size="100%" />
      <View>
        <Text numberOfLines={2} style={styles.name}>
          {name}
        </Text>
        {sub ? <Text style={[txt.small, styles.sub]}>{sub}</Text> : null}
        {goal ? <Text style={[txt.small, styles.goal]}>{goal}</Text> : null}
      </View>
    </Pressable>
  );
}

export const cardGrid = css({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(134px, 1fr))', gap: '18px 14px' });

const styles = StyleSheet.create({
  card: { minWidth: 0, gap: 8, padding: 7, borderRadius: RADIUS },
  lit: { backgroundColor: ink.hover },
  on: { boxShadow: `0 0 0 2px ${ink.selected}` },
  name: { fontFamily: font.strong, fontSize: 14, lineHeight: 18, color: ink.text },
  sub: { marginTop: 2 },
  goal: { color: ink.muted },
});
