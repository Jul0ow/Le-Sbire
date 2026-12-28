import { Text, type StyleProp, type TextStyle } from 'react-native';

import { type } from './theme.generated';

type Props = {
  children: string;
  size: number;
  style: StyleProp<TextStyle>;
  /** Niveau de titre lu sur le web. */
  level?: 1 | 2 | 3;
  lines?: number;
};

/** Titre en Almendra. Ses chiffres anciens se lisent mal : ils passent en Fira Sans, à 92 % du corps. */
export function Title({ children, size, style, level, lines = 1 }: Props) {
  return (
    <Text accessibilityRole="header" {...(level ? { 'aria-level': level } : null)} numberOfLines={lines} style={style}>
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
