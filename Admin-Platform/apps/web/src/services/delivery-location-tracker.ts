import type { DeliveryLocationUpdate } from "@/services/delivery-api-service";

export const DELIVERY_LOCATION_SEND_INTERVAL_MS = 15_000;
export const DELIVERY_LOCATION_DUPLICATE_DISTANCE_METRES = 10;
export const DELIVERY_LOCATION_FORCE_SEND_MS = 60_000;

export type DeliveryLocationTrackerError = "DENIED" | "UNAVAILABLE" | "TIMEOUT" | "ERROR";

export interface SentLocation {
  latitude: number;
  longitude: number;
  sentAt: number;
}

function radians(value: number) {
  return (value * Math.PI) / 180;
}

export function coordinateDistanceMetres(
  a: Pick<SentLocation, "latitude" | "longitude">,
  b: Pick<SentLocation, "latitude" | "longitude">,
) {
  const earthRadiusMetres = 6_371_000;
  const latitudeDelta = radians(b.latitude - a.latitude);
  const longitudeDelta = radians(b.longitude - a.longitude);
  const latitudeA = radians(a.latitude);
  const latitudeB = radians(b.latitude);
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(latitudeA) * Math.cos(latitudeB) * Math.sin(longitudeDelta / 2) ** 2;
  return earthRadiusMetres * 2 * Math.atan2(Math.sqrt(haversine), Math.sqrt(1 - haversine));
}

export function shouldSendDeliveryLocation(
  previous: SentLocation | null,
  next: Pick<SentLocation, "latitude" | "longitude">,
  now: number,
) {
  if (!previous) return true;
  const elapsed = now - previous.sentAt;
  if (elapsed < DELIVERY_LOCATION_SEND_INTERVAL_MS) return false;
  return (
    elapsed >= DELIVERY_LOCATION_FORCE_SEND_MS ||
    coordinateDistanceMetres(previous, next) >= DELIVERY_LOCATION_DUPLICATE_DISTANCE_METRES
  );
}

export function geolocationErrorType(error: Pick<GeolocationPositionError, "code">) {
  if (error.code === 1) return "DENIED" as const;
  if (error.code === 2) return "UNAVAILABLE" as const;
  if (error.code === 3) return "TIMEOUT" as const;
  return "ERROR" as const;
}

export function positionToDeliveryLocation(position: GeolocationPosition): DeliveryLocationUpdate {
  return {
    requestId: globalThis.crypto.randomUUID(),
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    heading: position.coords.heading,
    speed: position.coords.speed,
    recordedAt: new Date(position.timestamp).toISOString(),
  };
}

export function watchDeliveryLocation(
  geolocation: Geolocation,
  onPosition: PositionCallback,
  onError: (type: DeliveryLocationTrackerError) => void,
) {
  const watchId = geolocation.watchPosition(
    onPosition,
    (error) => onError(geolocationErrorType(error)),
    { enableHighAccuracy: true, maximumAge: 5_000, timeout: 20_000 },
  );
  return () => geolocation.clearWatch(watchId);
}
