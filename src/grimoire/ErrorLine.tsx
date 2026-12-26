import { Pressable, StyleSheet, Text } from 'react-native';

import { color, radius, shadow, size, type } from './theme.generated';

export function ErrorLine({ children, onPress }: { children: string; onPress?: () => void }) {
  return (
    <Pressable accessibilityRole="alert" onPress={onPress} accessibilityLiveRegion="polite" style={styles.box}>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={styles.text}>
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    height: size.error,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: radius.panel,
    backgroundColor: color.error,
    boxShadow: shadow.error,
  },
  text: { ...type.errorLine, color: color.onError, textAlign: 'center' },
});
