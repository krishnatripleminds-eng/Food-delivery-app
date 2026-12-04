"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  type CustomerLocation,
  type CustomerLocationStatus,
  getCurrentLocation,
  locationFromPosition,
  manualLocation,
} from "@/services/location-service";
import type { ResolvedPlace } from "@/services/maps-service";
import { reverseGeocode } from "@/services/maps-service";

interface CustomerLocationContextValue {
  location: CustomerLocation | null;
  status: CustomerLocationStatus;
  error: string | null;
  requestCurrentLocation: () => Promise<CustomerLocation | null>;
  setManualLocation: (label: string) => void;
  setResolvedLocation: (place: ResolvedPlace) => void;
}

const CustomerLocationContext = createContext<CustomerLocationContextValue | null>(null);

export function CustomerLocationProvider({ children }: { children: ReactNode }) {
  const [location, setLocation] = useState<CustomerLocation | null>(null);
  const [status, setStatus] = useState<CustomerLocationStatus>("IDLE");
  const [error, setError] = useState<string | null>(null);

  const requestCurrentLocation = useCallback(async () => {
    if (status === "REQUESTING" || status === "GRANTED") {
      return status === "GRANTED" ? location : null;
    }
    setStatus("REQUESTING");
    setError(null);
    try {
      const position = await getCurrentLocation();
      let address: Awaited<ReturnType<typeof reverseGeocode>> | undefined;
      try {
        address = await reverseGeocode(position.coords.latitude, position.coords.longitude);
      } catch {
        // GPS remains usable when Maps is disabled, unavailable, or has no result.
      }
      const nextLocation = locationFromPosition(
        position,
        address
          ? {
              addressLine1: address.addressLine1,
              area: address.area,
              city: address.city,
              country: address.country,
              countryCode: address.countryCode,
              district: address.district,
              formattedAddress: address.formattedAddress,
              locality: address.locality,
              placeId: address.placeId,
              postalCode: address.postalCode,
              provider: address.provider,
              state: address.state,
              region: address.region,
            }
          : undefined,
      );
      setLocation(nextLocation);
      setStatus("GRANTED");
      return nextLocation;
    } catch (cause) {
      const message =
        cause instanceof Error ? cause.message : "We could not determine your location.";
      setError(message);
      setStatus(
        message.includes("turned off")
          ? "DENIED"
          : message.includes("timed out")
            ? "TIMEOUT"
            : message.includes("unavailable")
              ? "UNAVAILABLE"
              : "ERROR",
      );
      return null;
    }
  }, [location, status]);

  const setManual = useCallback((label: string) => {
    setLocation(manualLocation(label));
    setError(null);
    setStatus("IDLE");
  }, []);
  const setResolved = useCallback((place: ResolvedPlace) => {
    setLocation({
      addressLine1: place.addressLine1,
      area: place.area,
      city: place.city,
      country: place.country,
      countryCode: place.countryCode,
      district: place.district,
      formattedAddress: place.formattedAddress,
      latitude: place.latitude,
      locality: place.locality,
      longitude: place.longitude,
      placeId: place.placeId,
      postalCode: place.postalCode,
      provider: place.provider,
      region: place.region,
      source: "PLACE_SEARCH",
      state: place.state,
      timestamp: Date.now(),
      label: place.area && place.city ? `${place.area}, ${place.city}` : place.formattedAddress,
    });
    setError(null);
    setStatus("GRANTED");
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && location) window.localStorage.setItem("mealora-customer-location", JSON.stringify(location));
  }, [location]);

  const value = useMemo(
    () => ({
      error,
      location,
      requestCurrentLocation,
      setManualLocation: setManual,
      setResolvedLocation: setResolved,
      status,
    }),
    [error, location, requestCurrentLocation, setManual, setResolved, status],
  );
  useEffect(() => {
    if (status === "IDLE" && !location) void requestCurrentLocation();
  }, [location, requestCurrentLocation, status]);
  return (
    <CustomerLocationContext.Provider value={value}>{children}</CustomerLocationContext.Provider>
  );
}

export function useCustomerLocation() {
  const value = useContext(CustomerLocationContext);
  if (!value) throw new Error("useCustomerLocation must be used inside CustomerLocationProvider");
  return value;
}
