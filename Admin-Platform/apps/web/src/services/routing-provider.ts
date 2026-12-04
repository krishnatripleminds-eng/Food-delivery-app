import type { LocationSearchOptions } from "@/services/location-provider";
import type { GeoPoint } from "@/types/order";

export interface RouteResult {
  distanceMetres: number;
  durationSeconds: number;
  geometry: Array<[longitude: number, latitude: number]>;
}

/** Provider-neutral routing contract. No public demo routing endpoint is used by the UI. */
export interface RoutingProvider {
  getRoute(
    origin: GeoPoint,
    destination: GeoPoint,
    options?: LocationSearchOptions,
  ): Promise<RouteResult>;
}
