import { Text } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { ScreenShell } from '@/ui/ScreenShell';

// Page de retour OAuth (web) : termine la session d'authentification.
WebBrowser.maybeCompleteAuthSession();

export default function Callback() {
  return (
    <ScreenShell>
      <Text style={{ color: '#F2F2F7', fontSize: 18 }}>Connexion…</Text>
    </ScreenShell>
  );
}
