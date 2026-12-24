import { Text, type StyleProp, type TextStyle } from 'react-native';

import { type } from './theme.generated';

/** Titre en Almendra. Ses chiffres anciens se lisent mal : ils passent en Fira Sans, à 92 % du corps. */
export function Title({ children, size, style }: { children: string; size: number; style: StyleProp<TextStyle> }) {
  return (
    <Text accessibilityRole="header" numberOfLines={1} style={style}>
      {children.split(/(\d+)/).map((part, i) =>
        i % 2 ? (
          <Text key={i} style={{ fontFamily: type.option.fontFamily, fontSize: size * 0.92 }}>
            {part}
          </Text>
        ) : (
          part
        ),
      )}
    </Text>
  );
}
