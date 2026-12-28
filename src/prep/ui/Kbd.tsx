import { StyleSheet, Text } from 'react-native';

import { font, ink } from './kit';

export const Kbd = ({ children }: { children: string }) => (
  <Text aria-hidden style={styles.key}>
    {children}
  </Text>
);

const styles = StyleSheet.create({
  key: { marginRight: 8, paddingHorizontal: 6, borderWidth: 1, borderColor: ink.line, borderRadius: 3, fontFamily: font.body, fontSize: 12, lineHeight: 18, color: ink.muted },
});
