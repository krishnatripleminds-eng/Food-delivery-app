import * as Location from "expo-location";
import { AppState } from "react-native";
import { useEffect } from "react";
import { deliveryApi } from "../services/api";
import { useAuth } from "../state/auth";

const TRACKED_STATUSES = new Set(["PICKED_UP", "OUT_FOR_DELIVERY"]);

/** Keeps the shared backend location current while an active delivery is in progress. */
export function DeliveryLocationHeartbeat() {
  const auth = useAuth();
  useEffect(() => {
    if (!auth.user) return;
    let cancelled = false;
    let trackedAssignmentId: string | null = null;
    let subscription: Location.LocationSubscription | null = null;

    const stop = () => {
      subscription?.remove();
      subscription = null;
      trackedAssignmentId = null;
    };
    const sync = async () => {
      if (cancelled || AppState.currentState !== "active") return;
      const token = await auth.token();
      if (!token || cancelled) return;
      const active = await deliveryApi.active(token).catch(() => null);
      if (!active || !TRACKED_STATUSES.has(active.status)) { stop(); return; }
      if (trackedAssignmentId === active.id && subscription) return;
      stop();
      let permission = await Location.getForegroundPermissionsAsync();
      if (!permission.granted && permission.canAskAgain) permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted || cancelled || AppState.currentState !== "active") return;
      trackedAssignmentId = active.id;
      subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, timeInterval: 10000, distanceInterval: 25 }, (position) => {
        if (cancelled || AppState.currentState !== "active") return;
        void deliveryApi.location(token, active.id, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy ?? 0,
          heading: position.coords.heading,
          speed: position.coords.speed,
          recordedAt: new Date(position.timestamp).toISOString(),
        }).catch(() => undefined);
      });
    };

    void sync();
    const timer = setInterval(() => void sync(), 10000);
    const appState = AppState.addEventListener("change", (state) => { if (state === "active") void sync(); else stop(); });
    return () => { cancelled = true; clearInterval(timer); appState.remove(); stop(); };
  }, [auth]);
  return null;
}
