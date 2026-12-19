import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDevices, type Device } from '../spotify/player';
import { describeSpotifyError } from '../spotify/errors';
import { prefs } from '../spotify/tokenStore';
import { Button } from './Button';
import { colors, spacing } from './theme';

export const LAST_DEVICE_KEY = 'lastDeviceId';

type Props = { onSelect(deviceId: string): void };

export function DevicePicker({ onSelect }: Props) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setDevices(await getDevices());
      setError(null);
    } catch (e) {
      setDevices([]);
      setError(describeSpotifyError(e));
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const choose = async (id: string) => {
    await prefs.set(LAST_DEVICE_KEY, id);
    onSelect(id);
  };

  return (
    <View style={styles.box}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {devices && devices.length === 0 ? (
        <Text style={styles.muted}>Aucun appareil Spotify actif — ouvre Spotify sur l'appareil voulu</Text>
      ) : null}
      {(devices ?? []).map((d) => (
        <Button key={d.id} title={d.name} label={`Appareil ${d.name}`} variant="ghost" onPress={() => void choose(d.id)} />
      ))}
      <Button title="Actualiser" onPress={() => void refresh()} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  muted: { color: colors.textMuted },
  error: { color: colors.danger },
});
