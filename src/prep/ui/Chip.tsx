import { Pressable, StyleSheet, Text } from 'react-native';

import { font, ink, isHovered } from './kit';

type Props = { title: string; label?: string; pressed?: boolean; onPress: () => void };

/** Filtre ou onglet (`pressed` donné), ou petite action. */
export function Chip({ title, label, pressed, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      {...(pressed === undefined ? null : { 'aria-pressed': pressed, accessibilityState: { selected: pressed } })}
      onPress={onPress}
      style={(s) => [styles.chip, isHovered(s) && styles.hover, pressed && styles.on]}
    >
      <Text style={[styles.text, pressed && styles.textOn]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 30,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: ink.line,
    borderRadius: 15,
  },
  hover: { borderColor: ink.lineHover },
  on: { borderColor: ink.selected },
  text: { fontFamily: font.body, fontSize: 13, lineHeight: 18, color: ink.muted },
  textOn: { color: ink.selected },
});
