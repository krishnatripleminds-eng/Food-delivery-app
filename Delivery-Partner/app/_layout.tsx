import { Stack } from 'expo-router';
import { AuthProvider } from '../src/state/auth';
import { PresenceHeartbeat } from '../src/components/PresenceHeartbeat';
import { AppUpdatePrompt } from '../src/components/AppUpdatePrompt';

export default function RootLayout() {
  return <AuthProvider><PresenceHeartbeat /><AppUpdatePrompt /><Stack screenOptions={{ headerShown: false }} /></AuthProvider>;
}
