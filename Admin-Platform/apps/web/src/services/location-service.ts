import type { LocationProviderId, LocationSource } from "@/services/location-provider";

export type { ResolvedPlace } from "@/services/maps-service";

export type CustomerLocationStatus =
  | "IDLE"
  | "REQUESTING"
  | "GRANTED"
  | "DENIED"
  | "UNAVAILABLE"
  | "TIMEOUT"
  | "ERROR";

export type CustomerLocationSource = LocationSource;

export interface CustomerLocation {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  addressLine1?: string;
  area?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  district?: string;
  formattedAddress?: string;
  locality?: string;
  placeId?: string;
  postalCode?: string;
  provider?: LocationProviderId;
  region?: string;
  state?: string;
  timestamp: number;
  source: CustomerLocationSource;
  label: string;
}

export interface NormalizedAddress {
  addressLine1: string;
  addressLine2?: string;
  locality?: string;
  city: string;
  district?: string;
  state: string;
  postalCode: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  googlePlaceId?: string;
}

export function getCurrentLocation(): Promise<GeolocationPosition> {
  if (typeof window === "undefined" || !window.isSecureContext || !navigator.geolocation) {
    return Promise.reject(new Error("Location access is unavailable in this browser."));
  }
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve(position),
      (error) =>
        reject(
          new Error(
            error.code === 1
              ? "Location access is turned off."
              : error.code === 2
                ? "Location is unavailable right now."
                : error.code === 3
                  ? "Location request timed out. Try entering your location manually."
                  : "We could not determine your location.",
          ),
        ),
      { enableHighAccuracy: false, maximumAge: 300_000, timeout: 30_000 },
    );
  });
}

export function locationFromPosition(
  position: GeolocationPosition,
  address?: Partial<
    Pick<
      CustomerLocation,
      | "area"
      | "addressLine1"
      | "city"
      | "country"
      | "countryCode"
      | "district"
      | "formattedAddress"
      | "locality"
      | "placeId"
      | "postalCode"
      | "provider"
      | "region"
      | "state"
    >
  >,
): CustomerLocation {
  return {
    accuracy: position.coords.accuracy,
    ...address,
    label: address?.area && address.city ? `${address.area}, ${address.city}` : "Current location",
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    source: "GPS",
    timestamp: position.timestamp,
  };
}

export function manualLocation(label: string): CustomerLocation {
  return { label, source: "MANUAL", timestamp: Date.now() };
}

export function normalizeAddress(address: NormalizedAddress): NormalizedAddress {
  return {
    ...address,
    addressLine1: address.addressLine1.trim(),
    city: address.city.trim(),
    state: address.state.trim(),
    postalCode: address.postalCode.replace(/\s/g, "").trim(),
    countryCode: address.countryCode.trim().toUpperCase(),
  };
}
