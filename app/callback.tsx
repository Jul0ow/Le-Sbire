import { useEffect, useRef, useState } from 'react';
import { Platform, Text } from 'react-native';

import { finishWebLogin } from '@/spotify/auth';
import { Button } from '@/ui/Button';
import { ScreenShell } from '@/ui/ScreenShell';

/** Page de retour de Spotify. En natif, la connexion se termine dans `useSpotifyLogin`. */
export default function Callback() {
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web' || started.current) return;
    started.current = true;
    finishWebLogin(window.location.search).then(
      (returnTo) => window.location.replace(returnTo),
      (e: unknown) => setError(e instanceof Error ? e.message : String(e)),
    );
  }, []);

  return (
    <ScreenShell>
      <Text style={{ color: '#F2F2F7', fontSize: 18 }}>{error ? `Connexion à Spotify impossible : ${error}` : 'Connexion…'}</Text>
      {error ? <Button title="Revenir" onPress={() => window.location.replace(__DEV__ ? '/lab' : '/login')} /> : null}
    </ScreenShell>
  );
}
