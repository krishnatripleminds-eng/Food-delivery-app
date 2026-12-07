import { Stack } from 'expo-router';
import { AuthProvider } from '../src/state/auth';
import { PresenceHeartbeat } from '../src/components/PresenceHeartbeat';
import { DeliveryLocationHeartbeat } from '../src/components/DeliveryLocationHeartbeat';
import { AppUpdatePrompt } from '../src/components/AppUpdatePrompt';

export default function RootLayout() {
  return <AuthProvider><PresenceHeartbeat /><DeliveryLocationHeartbeat /><AppUpdatePrompt /><Stack screenOptions={{ headerShown: false }} /></AuthProvider>;
}
