import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import * as Updates from 'expo-updates';

export function AppUpdatePrompt({ safeToRestart, safetyReady = true }: { safeToRestart: boolean; safetyReady?: boolean }) {
  const lastCheckedAt = useRef(0);
  const prompted = useRef(false);
  const safeRestartRef = useRef(safeToRestart);
  safeRestartRef.current = safeToRestart;
  useEffect(() => {
    if (!safetyReady || __DEV__ || !Updates.isEnabled) return;
    let cancelled = false;
    const check = async () => {
      if (Date.now() - lastCheckedAt.current < 30 * 60 * 1000) return;
      lastCheckedAt.current = Date.now();
      try {
        const result = await Updates.checkForUpdateAsync();
        if (cancelled || !result.isAvailable) return;
        await Updates.fetchUpdateAsync();
        if (cancelled || prompted.current) return;
        prompted.current = true;
        Alert.alert(
          'Mealora update ready',
          safeRestartRef.current
            ? 'A compatible update is downloaded. Restart now to use it, or continue and it will be ready the next time you open the app.'
            : 'A compatible update is downloaded. Your order will not be interrupted; it will be applied the next time you reopen Mealora.',
          safeRestartRef.current
            ? [{ text: 'Later', style: 'cancel' }, { text: 'Restart now', onPress: () => { void Updates.reloadAsync().catch(() => undefined); } }]
            : [{ text: 'Got it', style: 'default' }],
        );
      } catch { /* Keep app startup independent from the update service. */ }
    };
    void check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void check();
    });
    return () => { cancelled = true; subscription.remove(); };
  }, [safetyReady]);
  return null;
}
