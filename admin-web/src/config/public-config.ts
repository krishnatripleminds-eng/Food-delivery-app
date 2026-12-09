// The admin portal must read the same shared production database as the
// Restaurant app. Keep the local override for development, but default the
// deployed portal to the production Render API used by partner onboarding.
const DEFAULT_API_BASE_URL = "https://mealora-restaurant-api.onrender.com/api/v1";

function optional(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function url(value: string | undefined, fallback: string): string {
  const candidate = optional(value) ?? fallback;
  try {
    return new URL(candidate).toString().replace(/\/$/, "");
  } catch {
    throw new Error(`Invalid public URL: ${candidate}`);
  }
}

function flag(value: string | undefined): boolean {
  return value === "true" || value === "1";
}

/** Browser-safe configuration only. Never add server credentials to this module. */
export const publicConfig = {
  appEnv: optional(process.env.NEXT_PUBLIC_APP_ENV) ?? "development",
  webBaseUrl: url(process.env.NEXT_PUBLIC_WEB_BASE_URL, "http://localhost:3000"),
  apiBaseUrl: url(process.env.NEXT_PUBLIC_API_BASE_URL, DEFAULT_API_BASE_URL),
  firebase: {
    enabled: flag(process.env.NEXT_PUBLIC_ENABLE_FIREBASE_AUTH),
    apiKey: optional(process.env.NEXT_PUBLIC_FIREBASE_API_KEY),
    authDomain: optional(process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN),
    projectId: optional(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
    storageBucket: optional(process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET),
    messagingSenderId: optional(process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
    appId: optional(process.env.NEXT_PUBLIC_FIREBASE_APP_ID),
  },
  maps: {
    enabled: flag(process.env.NEXT_PUBLIC_ENABLE_GOOGLE_MAPS),
    browserKey: optional(process.env.NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY),
    maptilerKey: optional(process.env.NEXT_PUBLIC_MAPTILER_API_KEY),
  },
  serviceZoneDemoMode: flag(process.env.NEXT_PUBLIC_SERVICE_ZONE_DEMO_MODE),
  deliveryMapDemoMode: flag(process.env.NEXT_PUBLIC_DELIVERY_MAP_DEMO_MODE),
  location: {
    provider: optional(process.env.NEXT_PUBLIC_LOCATION_PROVIDER) ?? "open-meteo",
  },
} as const;
