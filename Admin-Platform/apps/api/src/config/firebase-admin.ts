import type { Environment } from "./environment";

export function getFirebaseAdminConfig(environment: Environment) {
  if (!environment.ENABLE_FIREBASE_AUTH) return undefined;

  if (
    !environment.FIREBASE_PROJECT_ID ||
    !environment.FIREBASE_CLIENT_EMAIL ||
    !environment.FIREBASE_PRIVATE_KEY
  ) {
    throw new Error(
      "Firebase Admin is enabled but FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY are incomplete.",
    );
  }

  return {
    projectId: environment.FIREBASE_PROJECT_ID,
    clientEmail: environment.FIREBASE_CLIENT_EMAIL,
    privateKey: environment.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  } as const;
}
