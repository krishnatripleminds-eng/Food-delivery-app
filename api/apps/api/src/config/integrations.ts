import type { Environment } from "./environment";

/**
 * Readiness-only integration settings. This module deliberately does not
 * initialize SDKs or make network calls; provider wiring belongs to a later
 * backend phase.
 */
export function getIntegrationReadiness(environment: Environment) {
  return {
    firebaseAuth: {
      enabled: environment.ENABLE_FIREBASE_AUTH,
      configured: Boolean(
        environment.FIREBASE_PROJECT_ID &&
          environment.FIREBASE_CLIENT_EMAIL &&
          environment.FIREBASE_PRIVATE_KEY,
      ),
    },
    googleMaps: {
      browserEnabled: environment.ENABLE_GOOGLE_MAPS,
      serverEnabled: environment.ENABLE_GOOGLE_MAPS_SERVER,
      serverConfigured: Boolean(environment.GOOGLE_MAPS_SERVER_KEY),
    },
    payments: {
      enabled: environment.ENABLE_PAYMENT_PROVIDER,
      configured: Boolean(
        environment.PAYMENT_PROVIDER &&
          environment.PAYMENT_PROVIDER_PUBLIC_KEY &&
          environment.PAYMENT_PROVIDER_SECRET_KEY,
      ),
    },
    notifications: {
      enabled: environment.ENABLE_NOTIFICATIONS,
      configured: Boolean(
        environment.NOTIFICATION_PROVIDER && environment.NOTIFICATION_PROVIDER_KEY,
      ),
    },
  } as const;
}

export function getCorsOrigins(origins: string[]): string[] {
  return origins;
}
