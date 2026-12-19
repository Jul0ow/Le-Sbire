import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDevices, type Device } from '../spotify/player';
import { describeSpotifyError } from '../spotify/errors';
import { prefs } from '../spotify/tokenStore';
import { Button } from './Button';
import { colors, spacing } from './theme';

export const LAST_DEVICE_KEY = 'lastDeviceId';

type Props = {
  onSelect(deviceId: string): void;
  /** Appareil actuellement retenu : nommé s'il est dans la liste, signalé sinon. */
  selectedId?: string | null;
};

export function DevicePicker({ onSelect, selectedId }: Props) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(
    () =>
      getDevices().then(
        (list) => {
          setDevices(list);
          setError(null);
        },
        (e: unknown) => {
          setDevices([]);
          setError(describeSpotifyError(e));
        },
      ),
    [],
  );

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const choose = async (id: string) => {
    await prefs.set(LAST_DEVICE_KEY, id);
    onSelect(id);
  };

  const selected = selectedId ? devices?.find((d) => d.id === selectedId) : undefined;

  return (
    <View style={styles.box}>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {devices && devices.length === 0 ? (
        <Text style={styles.muted}>Aucun appareil Spotify actif — ouvre Spotify sur l’appareil voulu</Text>
      ) : null}
      {selected ? <Text style={styles.text}>Appareil choisi : {selected.name}</Text> : null}
      {selectedId && devices && !selected ? (
        <Text style={styles.muted}>Appareil retenu introuvable — choisis-en un autre</Text>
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
  text: { color: colors.text, fontWeight: '600' },
  error: { color: colors.danger },
});
