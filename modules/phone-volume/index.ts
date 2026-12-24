import { requireOptionalNativeModule } from 'expo';

export type PhoneVolumeState = {
  /** Cran actuel, de 0 à `max`. */
  step: number;
  max: number;
  /** Le téléphone interdit de changer son volume. */
  fixed: boolean;
  /** Une app joue du son en ce moment. */
  playing: boolean;
  /** Nom de la sortie Bluetooth reliée, s'il y en a une. */
  bluetooth: string | null;
  /** Noms sous lesquels Spotify peut annoncer ce téléphone. */
  names: string[];
};

export type PhoneVolume = {
  getState(): PhoneVolumeState;
  setStep(step: number): void;
  /** Rejoint `step` cran par cran. Faux si un autre ordre l'a interrompu. */
  fadeTo(step: number, durationMs: number): Promise<boolean>;
  cancelFade(): void;
  nextTrack(): void;
};

/** null hors d'Android. */
export const phoneVolume = requireOptionalNativeModule<PhoneVolume>('PhoneVolume');
