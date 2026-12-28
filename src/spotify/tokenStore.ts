import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

export type SpotifyTokens = { accessToken: string; refreshToken: string; expiresAt: number };

const TOKENS_KEY = 'spotify.tokens';
const PREF_PREFIX = 'pref.';

// Natif : expo-secure-store. Web : localStorage (try/catch : indisponible en navigation privée, etc.).
async function readRaw(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function writeRaw(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(key, value);
    } catch {
      // stockage indisponible : on ignore
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function removeRaw(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.removeItem(key);
    } catch {
      // stockage indisponible : on ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export const tokenStore = {
  async get(): Promise<SpotifyTokens | null> {
    const raw = await readRaw(TOKENS_KEY);
    if (!raw) return null;
    try {
      const t = JSON.parse(raw) as Partial<SpotifyTokens>;
      if (
        typeof t.accessToken === 'string' &&
        typeof t.refreshToken === 'string' &&
        typeof t.expiresAt === 'number'
      ) {
        return { accessToken: t.accessToken, refreshToken: t.refreshToken, expiresAt: t.expiresAt };
      }
    } catch {
      // JSON corrompu : traité comme absent
    }
    return null;
  },
  set(t: SpotifyTokens): Promise<void> {
    return writeRaw(TOKENS_KEY, JSON.stringify(t));
  },
  clear(): Promise<void> {
    return removeRaw(TOKENS_KEY);
  },
};

/** Dernier appareil choisi, en jeu ou pendant la préparation. */
export const LAST_DEVICE_KEY = 'lastDeviceId';

// Préférences locales (même stockage).
export const prefs = {
  get(key: string): Promise<string | null> {
    return readRaw(PREF_PREFIX + key);
  },
  set(key: string, value: string): Promise<void> {
    return writeRaw(PREF_PREFIX + key, value);
  },
};
