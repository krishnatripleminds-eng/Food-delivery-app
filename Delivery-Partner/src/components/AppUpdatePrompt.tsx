import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import * as Updates from "expo-updates";
import { deliveryApi } from "../services/api";
import { useAuth } from "../state/auth";

export function AppUpdatePrompt() {
  const auth = useAuth();
  const [safeToRestart, setSafeToRestart] = useState(false);
  const [safetyReady, setSafetyReady] = useState(false);
  const lastCheckedAt = useRef(0);
  const prompted = useRef(false);
  const safeRestartRef = useRef(safeToRestart);
  safeRestartRef.current = safeToRestart;
  useEffect(() => {
    if (auth.loading) return;
    let cancelled = false;
    setSafetyReady(false);
    const inspectAssignment = async () => {
      if (!auth.user) {
        if (!cancelled) { setSafeToRestart(true); setSafetyReady(true); }
        return;
      }
      try {
        const token = await auth.token();
        const active = token ? await deliveryApi.active(token) : null;
        if (!cancelled) { setSafeToRestart(!active); setSafetyReady(true); }
      } catch {
        if (!cancelled) { setSafeToRestart(false); setSafetyReady(true); }
      }
    };
    void inspectAssignment();
    return () => { cancelled = true; };
  }, [auth.loading, auth.user, auth.token]);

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
          "Mealora Delivery update ready",
          safeRestartRef.current
            ? "A compatible update is downloaded. Restart now to use it, or apply it the next time you open the app."
            : "A compatible update is downloaded. Your active delivery will not be interrupted; it will apply the next time you reopen Mealora Delivery.",
          safeRestartRef.current
            ? [{ text: "Later", style: "cancel" }, { text: "Restart now", onPress: () => { void Updates.reloadAsync().catch(() => undefined); } }]
            : [{ text: "Got it" }],
        );
      } catch { /* Update checks must not interrupt a delivery. */ }
    };
    void check();
    const subscription = AppState.addEventListener("change", (state) => { if (state === "active") void check(); });
    return () => { cancelled = true; subscription.remove(); };
  }, [safetyReady]);
  return null;
}
