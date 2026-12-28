import { useListener } from '../listen/useListener';
import { MoreMenu } from '../ui/MoreMenu';

/** Où joue la musique pendant la préparation. */
export function DeviceMenu() {
  const { devices, deviceId, chooseDevice, findDevices } = useListener();
  const name = devices.find((d) => d.id === deviceId)?.name;
  return (
    <MoreMenu
      title={name ?? 'Choisir un appareil'}
      label={name ? `Appareil d’écoute : ${name}. Changer` : 'Choisir un appareil d’écoute'}
      onOpen={() => void findDevices()}
      items={[
        ...devices.map((d) => ({ title: d.name, on: d.id === deviceId, onPress: () => chooseDevice(d.id) })),
        { title: 'Chercher à nouveau', onPress: () => void findDevices() },
      ]}
    />
  );
}
