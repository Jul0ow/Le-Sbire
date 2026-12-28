import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { notifyTokensChanged } from '@/auth/useAuthState';
import { supabase } from '@/data/supabase';
import { useSpotifyLogin } from '@/spotify/auth';
import { describeSpotifyError } from '@/spotify/errors';
import { tokenStore } from '@/spotify/tokenStore';
import { Btn } from '@/prep/ui/Btn';
import { Field } from '@/prep/ui/Field';
import { font, ink, txt } from '@/prep/ui/kit';
import { SoberPage } from '@/ui/SoberPage';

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

  const cannotSignIn = busy || !email || !password;

  return (
    <SoberPage title="Le Sbire">
      {missing ? <Text style={styles.error}>{`Configuration manquante : ${missing}`}</Text> : null}

      <View style={styles.step}>
        <Text role="heading" aria-level={2} style={txt.h2}>
          1. Ton compte
        </Text>
        {signedIn ? (
          <Text style={txt.muted}>Connecté</Text>
        ) : (
          <>
            <Field
              tall
              label="Email"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              value={email}
              onChangeText={setEmail}
            />
            <Field
              tall
              label="Mot de passe"
              secureTextEntry
              autoComplete="password"
              value={password}
              onChangeText={setPassword}
              onSubmitEditing={() => {
                if (!cannotSignIn) void signIn();
              }}
            />
            <Btn
              kind="primary"
              title={busy ? 'Connexion…' : 'Se connecter'}
              disabled={cannotSignIn}
              onPress={() => void signIn()}
              style={styles.button}
            />
          </>
        )}
      </View>

      <View style={styles.step}>
        <Text role="heading" aria-level={2} style={txt.h2}>
          2. Spotify
        </Text>
        {spotifyDone ? (
          <Text style={txt.muted}>Connecté</Text>
        ) : (
          <>
            <Text style={txt.muted}>La musique passe par ton compte Spotify Premium.</Text>
            <Btn
              kind={signedIn ? 'primary' : 'plain'}
              title="Se connecter à Spotify"
              disabled={!spotify.ready || !signedIn}
              onPress={() => void connectSpotify()}
              style={styles.button}
            />
          </>
        )}
      </View>

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <Btn title="Voir la démo Grimoire" onPress={() => router.push('/grimoire/menu')} style={[styles.button, styles.demo]} />
    </SoberPage>
  );
}

const styles = StyleSheet.create({
  step: { gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: ink.line },
  // Se touche au pouce sur le téléphone.
  button: { height: 48 },
  demo: { marginTop: 8 },
  error: { fontFamily: font.body, fontSize: 14, lineHeight: 20, color: ink.gold },
});
