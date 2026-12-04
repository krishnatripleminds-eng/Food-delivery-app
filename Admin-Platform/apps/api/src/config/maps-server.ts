import type { Environment } from "./environment";

export function getMapsServerConfig(environment: Environment) {
  if (!environment.ENABLE_GOOGLE_MAPS_SERVER) return undefined;
  if (!environment.GOOGLE_MAPS_SERVER_KEY) {
    throw new Error("Server-side Google Maps is enabled but GOOGLE_MAPS_SERVER_KEY is missing.");
  }
  return { apiKey: environment.GOOGLE_MAPS_SERVER_KEY } as const;
}
