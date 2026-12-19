import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// Natif : AsyncStorage. Web : localStorage par défaut (undefined évite de
// planter au rendu statique, où window n'existe pas).
export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL ?? 'http://localhost:54321',
  process.env.EXPO_PUBLIC_SUPABASE_KEY ?? 'missing-key',
  {
    auth: {
      storage: Platform.OS === 'web' ? undefined : AsyncStorage,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
    },
  },
);
