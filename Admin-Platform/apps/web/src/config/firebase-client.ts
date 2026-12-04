import { getApps, initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { publicConfig } from "./public-config";

export const firebaseClientConfig = publicConfig.firebase;

export function getFirebaseAuth() {
  if (!firebaseClientConfig.enabled) {
    throw new Error("Firebase Authentication is disabled for this environment.");
  }
  const config = firebaseClientConfig;
  if (
    !config.apiKey ||
    !config.authDomain ||
    !config.projectId ||
    !config.storageBucket ||
    !config.messagingSenderId ||
    !config.appId
  ) {
    throw new Error("Firebase web configuration is incomplete.");
  }
  const app =
    getApps()[0] ??
    initializeApp({
      apiKey: config.apiKey,
      authDomain: config.authDomain,
      projectId: config.projectId,
      storageBucket: config.storageBucket,
      messagingSenderId: config.messagingSenderId,
      appId: config.appId,
    });
  return getAuth(app);
}
