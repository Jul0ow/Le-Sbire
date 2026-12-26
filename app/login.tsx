import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { notifyTokensChanged } from '@/auth/useAuthState';
import { supabase } from '@/data/supabase';
import { useSpotifyLogin } from '@/spotify/auth';
import { describeSpotifyError } from '@/spotify/errors';
import { tokenStore } from '@/spotify/tokenStore';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';

// Accès statique : Expo inline les variables EXPO_PUBLIC_* à la compilation.
function missingConfig(): string | null {
  if (!process.env.EXPO_PUBLIC_SUPABASE_URL) return 'EXPO_PUBLIC_SUPABASE_URL';
  if (!process.env.EXPO_PUBLIC_SUPABASE_KEY) return 'EXPO_PUBLIC_SUPABASE_KEY';
  if (!process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID) return 'EXPO_PUBLIC_SPOTIFY_CLIENT_ID';
  return null;
}

export default function Login() {
  const router = useRouter();
  const missing = missingConfig();
  const spotify = useSpotifyLogin();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [spotifyDone, setSpotifyDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    supabase.auth
      .getSession()
      .then(({ data }) => alive && setSignedIn(data.session !== null))
      .catch(() => {});
    tokenStore
      .get()
      .then((t) => alive && setSpotifyDone(t !== null))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function signIn() {
    setError(null);
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (err) setError('Email ou mot de passe incorrect');
      else setSignedIn(true);
    } catch {
      setError('Connexion impossible, vérifie ta connexion internet');
    } finally {
      setBusy(false);
    }
  }

  async function connectSpotify() {
    setError(null);
    try {
      await spotify.login();
      const t = await tokenStore.get();
      setSpotifyDone(t !== null);
      notifyTokensChanged();
    } catch (e) {
      setError(describeSpotifyError(e));
    }
  }

  return (
    <ScreenShell title="Connexion">
      {missing ? <Text style={styles.error}>{`Configuration manquante : ${missing}`}</Text> : null}

      <View style={styles.step}>
        <Text style={styles.stepTitle}>{signedIn ? '✓ ' : ''}1. Compte Le Sbire</Text>
        {signedIn ? null : (
          <>
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#7A7A8C"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            <TextInput
              style={styles.input}
              placeholder="Mot de passe"
              placeholderTextColor="#7A7A8C"
              secureTextEntry
              autoComplete="password"
              value={password}
              onChangeText={setPassword}
            />
            <Pressable
              accessibilityRole="button"
              disabled={busy || !email || !password}
              onPress={signIn}
              style={[styles.button, (busy || !email || !password) && styles.disabled]}
            >
              <Text style={styles.label}>Se connecter</Text>
            </Pressable>
          </>
        )}
      </View>

      <View style={styles.step}>
        <Text style={styles.stepTitle}>{spotifyDone ? '✓ ' : ''}2. Spotify</Text>
        {spotifyDone ? null : (
          <Pressable
            accessibilityRole="button"
            disabled={!spotify.ready || !signedIn}
            onPress={connectSpotify}
            style={[styles.button, (!spotify.ready || !signedIn) && styles.disabled]}
          >
            <Text style={styles.label}>Se connecter à Spotify</Text>
          </Pressable>
        )}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title="Voir la démo Grimoire" onPress={() => router.push('/grimoire/menu')} />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  step: { gap: 12, marginBottom: 16 },
  stepTitle: { color: '#F2F2F7', fontSize: 20, fontWeight: '600' },
  input: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: '#1C1C26',
    color: '#F2F2F7',
    paddingHorizontal: 16,
    fontSize: 18,
  },
  button: { minHeight: 56, borderRadius: 12, backgroundColor: '#1DB954', alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.4 },
  label: { color: '#0F0F14', fontSize: 18, fontWeight: '700' },
  error: { color: '#FF6B6B', fontSize: 16 },
});
