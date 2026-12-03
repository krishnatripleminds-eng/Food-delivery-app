import { Stack, useRouter, useSegments } from 'expo-router';
import { CartProvider } from '../state/cart';
import { AuthProvider, useAuth } from '../state/auth';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import { AppUpdatePrompt } from '../components/AppUpdatePrompt';
import { useCart } from '../state/cart';

function AuthGate() {
  const auth = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const cart = useCart();
  const onLogin = segments[0] === 'login';
  const safeToRestart = cart.isHydrated && !cart.hasPendingOrders && !['checkout', 'orders', 'order-tracking', 'order-success'].includes(String(segments[0] ?? ''));

  useEffect(() => {
    if (auth.loading) return;
    if (!auth.user && !onLogin) {
      router.replace('/login');
    } else if (auth.user && onLogin) {
      router.replace('/');
    }
  }, [auth.loading, auth.user, onLogin, router]);

  if (auth.loading || (!auth.user && !onLogin) || (auth.user && onLogin)) {
    return <View style={styles.loading}><ActivityIndicator color="#F2634B" size="large" /></View>;
  }

  return <><AppUpdatePrompt safeToRestart={safeToRestart} safetyReady={cart.isHydrated} /><Stack screenOptions={{ headerShown: false }} /></>;
}

export default function RootLayout() {
  return <SafeAreaProvider><AuthProvider><CartProvider><AuthGate /></CartProvider></AuthProvider></SafeAreaProvider>;
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', backgroundColor: '#F7F4EC', flex: 1, justifyContent: 'center' },
});
