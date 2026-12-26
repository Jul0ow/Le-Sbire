import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Icon } from './Motif';
import { color, size, space, type } from './theme.generated';
import { Title } from './Title';

type ScreenHeaderProps = { title: string; device: string | null; onDevice: () => void };

export function ScreenHeader({ title, device, onDevice }: ScreenHeaderProps) {
  const name = device ?? 'Aucun';
  const tint = device ? color.textMuted : color.errorText;
  return (
    <View style={styles.row}>
      <View style={styles.titleBox}>
        <Title size={type.sessionTitle.fontSize} style={styles.title}>
          {title}
        </Title>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Appareil de lecture : ${name}. Changer`}
        onPress={onDevice}
        style={({ pressed }) => [styles.device, pressed && styles.pressed]}
      >
        <Icon name="speaker" tint={tint} />
        <Text numberOfLines={1} style={[styles.deviceName, { color: tint }]}>
          {name}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: size.header, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: space.bar, paddingRight: 6 },
  titleBox: { flex: 1, minWidth: 0 },
  title: { ...type.sessionTitle, color: color.textGold },
  device: { height: size.touch, minWidth: size.touch, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10 },
  deviceName: { ...type.action, maxWidth: 120 },
  pressed: { transform: [{ scale: 0.97 }] },
});
