import type { Ref } from 'react';
import { Pressable, StyleSheet, Text, type HostInstance, type StyleProp, type ViewStyle } from 'react-native';

import { Kbd } from './Kbd';
import { font, ink, isHovered, RADIUS } from './kit';

type Props = {
  /** Texte affiché ; un seul signe avec `icon`. */
  title: string;
  /** Nom lu, quand le texte ne suffit pas. */
  label?: string;
  onPress: () => void;
  /** `primary` : l'action principale, une seule par page. */
  kind?: 'plain' | 'primary';
  icon?: boolean;
  /** Touche du clavier qui fait la même chose, montrée devant le texte. */
  hint?: string;
  disabled?: boolean;
  /** Pour un bouton qui ouvre un menu. */
  expanded?: boolean;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<HostInstance>;
};

export function Btn({ title, label, onPress, kind = 'plain', icon, hint, disabled, expanded, style, ref }: Props) {
  const primary = kind === 'primary';
  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      aria-expanded={expanded}
      disabled={disabled}
      onPress={onPress}
      style={(s) => [
        styles.btn,
        icon && styles.icon,
        primary && styles.primary,
        isHovered(s) && !disabled && (primary ? styles.primaryHover : styles.hover),
        disabled && styles.disabled,
        style,
      ]}
    >
      {hint ? <Kbd>{hint}</Kbd> : null}
      <Text numberOfLines={1} style={[styles.text, icon && styles.iconText]}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: 'row',
    height: 40,
    flexShrink: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: ink.line,
    borderRadius: RADIUS,
  },
  hover: { backgroundColor: ink.hover, borderColor: ink.lineHover },
  primary: { backgroundColor: ink.action, borderColor: ink.lineHover },
  primaryHover: { backgroundColor: ink.actionHover, borderColor: ink.actionLineHover },
  disabled: { opacity: 0.45 },
  icon: { width: 40, paddingHorizontal: 0 },
  text: { fontFamily: font.strong, fontSize: 14, lineHeight: 20, color: ink.text },
  iconText: { fontSize: 18, lineHeight: 22 },
});
