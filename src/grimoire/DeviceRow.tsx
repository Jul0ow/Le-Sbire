import { Pressable, StyleSheet, Text } from 'react-native';

import { Icon } from './Motif';
import { color, size, type } from './theme.generated';

export type DeviceKind = 'salon' | 'phone' | 'computer';
type DeviceRowProps = { name: string; kind: DeviceKind; active: boolean; onPress: () => void };

export function DeviceRow({ name, kind, active, onPress }: DeviceRowProps) {
  const tint = active ? color.amberBright : color.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <Icon name={kind} tint={tint} />
      <Text numberOfLines={1} style={[styles.name, { color: tint }]}>
        {name}
      </Text>
      {active ? <Text style={[styles.here, { color: tint }]}>lecture ici</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    height: size.row,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderTopWidth: 1,
    borderTopColor: color.bronzeLine,
  },
  name: { ...type.option, flex: 1, minWidth: 0 },
  here: type.detail,
  pressed: { transform: [{ scale: 0.97 }] },
});
