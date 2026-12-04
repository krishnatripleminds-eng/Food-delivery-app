import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { AppState } from 'react-native';
import { useEffect } from 'react';
import { deliveryApi } from '../services/api';
import { useAuth } from '../state/auth';

const PRESENCE_KEY = 'mealora.delivery.online';

export function PresenceHeartbeat() {
  const auth = useAuth();
  useEffect(() => {
    if (!auth.user) return;
    let active = true;
    const ping = async () => {
      if (!active || AppState.currentState !== 'active' || await AsyncStorage.getItem(PRESENCE_KEY) !== 'true') return;
      const token = await auth.token();
      if (!token) return;
      await deliveryApi.availability(token, true).catch(() => undefined);
      try {
        let permission = await Location.getForegroundPermissionsAsync();
        if (!permission.granted && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
        if (!permission.granted || !active || AppState.currentState !== 'active') return;
        const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        await deliveryApi.presenceLocation(token, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? 0,
          heading: position.coords.heading,
          speed: position.coords.speed,
          recordedAt: new Date(position.timestamp).toISOString(),
        }).catch(() => undefined);
      } catch {
        // Presence remains online, but location is shown as unavailable until permission is granted.
      }
    };
    void ping();
    const timer = setInterval(() => void ping(), 45_000);
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') void ping(); });
    return () => { active = false; clearInterval(timer); subscription.remove(); };
  }, [auth]);
  return null;
}

export { PRESENCE_KEY };
