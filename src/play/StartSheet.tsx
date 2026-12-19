import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { DEFAULT_MASTER } from '@/audio/engine';
import { prefs } from '@/spotify/tokenStore';
import { Button } from '@/ui/Button';
import { DevicePicker, LAST_DEVICE_KEY } from '@/ui/DevicePicker';
import { colors, spacing } from '@/ui/theme';
import { MASTER_KEY, MASTER_STEP, parseMaster, stepMaster } from './master';

type Props = {
  onStart(deviceId: string, master: number): void;
  /** Fermeture sans changement ; absent au premier lancement (un appareil est requis). */
  onCancel?(): void;
  /** Appareil déjà utilisé par le moteur (feuille rouverte en cours de séance). */
  initialDeviceId?: string | null;
};

// Feuille de lancement : appareil + volume général, puis « Commencer ».
export function StartSheet({ onStart, onCancel, initialDeviceId = null }: Props) {
  const [deviceId, setDeviceId] = useState<string | null>(initialDeviceId);
  const [master, setMaster] = useState(DEFAULT_MASTER);

  useEffect(() => {
    let live = true;
    void (async () => {
      const [last, saved] = await Promise.all([prefs.get(LAST_DEVICE_KEY), prefs.get(MASTER_KEY)]);
      if (!live) return;
      setDeviceId((d) => d ?? (last || null));
      setMaster(parseMaster(saved));
    })();
    return () => {
      live = false;
    };
  }, []);

  const start = async () => {
    if (!deviceId) return;
    await prefs.set(LAST_DEVICE_KEY, deviceId);
    await prefs.set(MASTER_KEY, String(master));
    onStart(deviceId, master);
  };

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel ?? (() => {})}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={styles.title}>Lancer la séance</Text>
          <DevicePicker onSelect={setDeviceId} selectedId={deviceId} />
          <View style={styles.row}>
            <Button title="−" label="Volume moins" onPress={() => setMaster((m) => stepMaster(m, -MASTER_STEP))} />
            <Text style={styles.volume}>Volume {master}</Text>
            <Button title="+" label="Volume plus" onPress={() => setMaster((m) => stepMaster(m, MASTER_STEP))} />
          </View>
          <Button title="Commencer" variant="primary" disabled={!deviceId} onPress={() => void start()} />
          {onCancel ? <Button title="Fermer" onPress={onCancel} /> : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: { backgroundColor: colors.surface, padding: spacing.lg, gap: spacing.md, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  title: { color: colors.text, fontSize: 22, fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  volume: { color: colors.text, fontSize: 18, fontWeight: '600' },
});
