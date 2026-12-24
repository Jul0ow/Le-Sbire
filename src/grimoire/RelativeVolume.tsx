import { StyleSheet, Text, View } from 'react-native';

import { RoundButton } from './Buttons';
import { RELATIVE_MAX, VOLUME_STEP } from './game';
import { signed } from './text';
import { color, size, type } from './theme.generated';

export function RelativeVolume({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const share = (Math.abs(value) / RELATIVE_MAX) * 50;
  return (
    <View>
      <Text style={styles.body}>Par rapport au volume général</Text>
      <View style={styles.row}>
        <RoundButton icon="minus" diameter={size.roundLg} label="Baisser cette ambiance" onPress={() => onChange(value - VOLUME_STEP)} />
        <Text accessibilityLiveRegion="polite" style={styles.value}>
          {signed(value)}
        </Text>
        <RoundButton icon="plus" diameter={size.roundLg} label="Monter cette ambiance" onPress={() => onChange(value + VOLUME_STEP)} />
      </View>
      <View aria-hidden>
        <View style={styles.gauge}>
          <View style={[styles.fill, { left: `${value < 0 ? 50 - share : 50}%`, width: `${share}%` }]} />
          <View style={styles.zero} />
        </View>
        <View style={styles.marks}>
          {[-RELATIVE_MAX, 0, RELATIVE_MAX].map((v) => (
            <Text key={v} style={styles.mark}>
              {signed(v)}
            </Text>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { ...type.body, color: color.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16 },
  value: { ...type.relativeValue, color: color.amberBright, fontVariant: ['tabular-nums'] },
  gauge: { height: 6, marginTop: 20, backgroundColor: color.well },
  fill: { position: 'absolute', top: 0, bottom: 0, backgroundColor: color.amber },
  zero: { position: 'absolute', left: '50%', top: -4, width: 2, height: 14, marginLeft: -1, backgroundColor: color.textMuted },
  marks: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  mark: { fontFamily: type.detail.fontFamily, fontSize: type.badge.fontSize, color: color.textMuted, fontVariant: ['tabular-nums'] },
});
