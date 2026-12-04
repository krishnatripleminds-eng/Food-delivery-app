import { mapsBrowserConfig } from "@/config/maps-browser";
import { publicConfig } from "@/config/public-config";
import type {
  LocationProvider,
  LocationSearchOptions,
  NormalizedLocation,
} from "@/services/location-provider";

export interface ResolvedPlace extends NormalizedLocation {
  addressLine1?: string;
  area?: string;
  city?: string;
  formattedAddress: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  state?: string;
}

export interface GooglePlaceLike {
  address_components?: Array<{ long_name: string; short_name?: string; types: string[] }>;
  formatted_address?: string;
  geometry?: { location?: { lat: () => number; lng: () => number } };
  place_id?: string;
}

export interface PlaceSuggestion {
  placeId: string;
  primaryText: string;
  secondaryText?: string;
}

export interface LocationSearchSession {
  search: (query: string, options?: LocationSearchOptions) => Promise<PlaceSuggestion[]>;
  select: (suggestion: PlaceSuggestion) => Promise<ResolvedPlace>;
}

type GoogleMapsWindow = Window & {
  google?: {
    maps?: {
      importLibrary?: (name: string) => Promise<unknown>;
      places?: unknown;
    };
  };
};

let loader: Promise<void> | null = null;

/** Loads the browser SDK only when an explicitly configured browser key is present. */
export function loadGoogleMaps(): Promise<void> {
  if (!mapsBrowserConfig.enabled || !mapsBrowserConfig.browserKey) {
    return Promise.reject(new Error("Google Maps is not configured for this environment."));
  }
  if (typeof window === "undefined") return Promise.reject(new Error("Maps are browser-only."));
  const browserKey = mapsBrowserConfig.browserKey;
  if ((window as GoogleMapsWindow).google?.maps) return Promise.resolve();
  if (loader) return loader;

  loader = new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>("script[data-google-maps-sdk]");
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Google Maps could not load.")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.async = true;
    script.defer = true;
    script.dataset.googleMapsSdk = "true";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(browserKey)}&libraries=places`;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Google Maps could not load."));
    document.head.appendChild(script);
  });
  return loader;
}

interface ModernGooglePlacePrediction {
  placeId: string;
  structuredFormat?: {
    mainText?: { toString: () => string };
    secondaryText?: { toString: () => string };
  };
  text?: { toString: () => string };
  toPlace: () => ModernGooglePlace;
}

interface ModernGooglePlace {
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }>;
  formattedAddress?: string;
  id?: string;
  location?: { lat?: number | (() => number); lng?: number | (() => number) };
  fetchFields: (request: { fields: string[] }) => Promise<void>;
}

interface ModernGooglePlacesLibrary {
  AutocompleteSessionToken: new () => unknown;
  AutocompleteSuggestion: {
    fetchAutocompleteSuggestions: (request: object) => Promise<{
      suggestions?: Array<{ placePrediction?: ModernGooglePlacePrediction }>;
    }>;
  };
}

function modernPlaceToResolvedPlace(place: ModernGooglePlace): ResolvedPlace | null {
  const latitude =
    typeof place.location?.lat === "function" ? place.location.lat() : place.location?.lat;
  const longitude =
    typeof place.location?.lng === "function" ? place.location.lng() : place.location?.lng;
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  return placeResultToResolvedPlace(
    {
      address_components: place.addressComponents?.map((component) => ({
        long_name: component.longText ?? "",
        short_name: component.shortText,
        types: component.types ?? [],
      })),
      formatted_address: place.formattedAddress,
      geometry: { location: { lat: () => latitude, lng: () => longitude } },
      place_id: place.id,
    },
    "PLACE_SEARCH",
  );
}

/** Creates a Places API (New) session with one session token per search interaction. */
async function createGoogleLocationSearchSession(): Promise<LocationSearchSession> {
  await loadGoogleMaps();
  const maps = (window as GoogleMapsWindow).google?.maps;
  if (!maps?.importLibrary) throw new Error("Google Places is unavailable.");
  const places = (await maps.importLibrary("places")) as Partial<ModernGooglePlacesLibrary>;
  if (!places.AutocompleteSessionToken || !places.AutocompleteSuggestion) {
    throw new Error("Google Places (New) is unavailable.");
  }
  const AutocompleteSessionToken = places.AutocompleteSessionToken;
  const AutocompleteSuggestion = places.AutocompleteSuggestion;
  const sessionToken = new AutocompleteSessionToken();
  const predictions = new Map<string, ModernGooglePlacePrediction>();

  return {
    async search(query, options = {}) {
      if (query.trim().length < 2) return [];
      const request: Record<string, unknown> = {
        input: query.trim(),
        sessionToken,
      };
      if (options.language) request.language = options.language;
      if (typeof options.latitude === "number" && typeof options.longitude === "number") {
        request.origin = { lat: options.latitude, lng: options.longitude };
      }
      const response = await AutocompleteSuggestion.fetchAutocompleteSuggestions(request);
      return (response.suggestions ?? []).flatMap((suggestion) => {
        const prediction = suggestion.placePrediction;
        if (!prediction?.placeId) return [];
        predictions.set(prediction.placeId, prediction);
        const primaryText =
          prediction.structuredFormat?.mainText?.toString() ?? prediction.text?.toString() ?? query;
        const secondaryText = prediction.structuredFormat?.secondaryText?.toString();
        return [{ placeId: prediction.placeId, primaryText, secondaryText }];
      });
    },
    async select(suggestion) {
      const prediction = predictions.get(suggestion.placeId);
      if (!prediction) throw new Error("That place is no longer available. Search again.");
      const place = prediction.toPlace();
      await place.fetchFields({
        fields: ["addressComponents", "formattedAddress", "id", "location"],
      });
      const resolved = modernPlaceToResolvedPlace(place);
      if (!resolved) throw new Error("The selected place did not include a valid location.");
      return resolved;
    },
  };
}

export function placeResultToResolvedPlace(
  place: GooglePlaceLike,
  source: "GPS" | "PLACE_SEARCH" = "PLACE_SEARCH",
): ResolvedPlace | null {
  const latitude = place.geometry?.location?.lat();
  const longitude = place.geometry?.location?.lng();
  if (typeof latitude !== "number" || typeof longitude !== "number") return null;
  const component = (type: string) =>
    place.address_components?.find((item) => item.types.includes(type))?.long_name;
  const countryComponent = place.address_components?.find((item) => item.types.includes("country"));
  const state = component("administrative_area_level_1");
  const district = component("administrative_area_level_2");
  const city = component("locality") ?? district;
  const locality = component("sublocality_level_1") ?? component("sublocality");
  const addressLine1 = [component("street_number"), component("route")].filter(Boolean).join(" ");
  return {
    addressLine1: addressLine1 || undefined,
    area: locality ?? component("neighborhood") ?? city,
    city,
    country: countryComponent?.long_name,
    countryCode: countryComponent?.short_name?.toUpperCase(),
    district,
    formattedAddress: place.formatted_address ?? "Selected location",
    latitude,
    locality,
    longitude,
    placeId: place.place_id,
    postalCode: component("postal_code"),
    provider: "GOOGLE",
    region: state,
    source,
    state,
    timestamp: Date.now(),
  };
}

async function reverseGoogleGeocode(latitude: number, longitude: number): Promise<ResolvedPlace> {
  await loadGoogleMaps();
  const maps = (window as GoogleMapsWindow).google?.maps as
    | {
        Geocoder?: new () => {
          geocode: (request: object) => Promise<{ results?: GoogleGeocodeResult[] }>;
        };
      }
    | undefined;
  if (!maps?.Geocoder) throw new Error("Google geocoding is unavailable.");
  const response = await new maps.Geocoder().geocode({
    location: { lat: latitude, lng: longitude },
  });
  const result = response.results?.[0];
  if (!result?.formatted_address) throw new Error("No address was found for this location.");

  const component = (type: string) =>
    result.address_components?.find((item) => item.types.includes(type))?.long_name;
  const countryComponent = result.address_components?.find((item) =>
    item.types.includes("country"),
  );
  const state = component("administrative_area_level_1");
  const district = component("administrative_area_level_2");
  const city = component("locality") ?? district;
  const locality = component("sublocality_level_1") ?? component("sublocality");
  const addressLine1 = [component("street_number"), component("route")].filter(Boolean).join(" ");
  return {
    addressLine1: addressLine1 || undefined,
    area: locality ?? component("neighborhood") ?? city,
    city,
    country: countryComponent?.long_name,
    countryCode: countryComponent?.short_name?.toUpperCase(),
    district,
    formattedAddress: result.formatted_address,
    latitude,
    locality,
    longitude,
    placeId: result.place_id,
    postalCode: component("postal_code"),
    provider: "GOOGLE",
    region: state,
    source: "GPS",
    state,
    timestamp: Date.now(),
  };
}

interface OpenMeteoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  admin2?: string;
  timezone?: string;
  feature_code?: string;
}

interface OpenMeteoSearchResponse {
  results?: OpenMeteoResult[];
}

interface BigDataCloudReverseResponse {
  latitude?: number;
  longitude?: number;
  countryName?: string;
  countryCode?: string;
  principalSubdivision?: string;
  city?: string;
  locality?: string;
  postcode?: string;
}

const openMeteoBaseUrl = "https://geocoding-api.open-meteo.com/v1/search";
const bigDataCloudReverseUrl = "https://api.bigdatacloud.net/data/reverse-geocode-client";

function openMeteoResultToPlace(result: OpenMeteoResult, source: "GPS" | "PLACE_SEARCH") {
  const city = result.name;
  const region = result.admin1 ?? result.admin2;
  const formattedAddress = [result.name, region, result.country].filter(Boolean).join(", ");
  return {
    area: result.name,
    city,
    country: result.country,
    countryCode: result.country_code?.toUpperCase(),
    district: result.admin2,
    formattedAddress,
    latitude: result.latitude,
    longitude: result.longitude,
    placeId: `OPEN_METEO:${result.id}`,
    provider: "OPEN_METEO" as const,
    region,
    source,
    state: region,
    timestamp: Date.now(),
  } satisfies ResolvedPlace;
}

async function createOpenMeteoLocationSearchSession(): Promise<LocationSearchSession> {
  const results = new Map<string, ResolvedPlace>();
  return {
    async search(query, options = {}) {
      if (query.trim().length < 2) return [];
      const queries = [query.trim()];
      const cityOnly = query.split(",")[0]?.trim();
      if (cityOnly && cityOnly !== query.trim()) queries.push(cityOnly);
      let matches: OpenMeteoResult[] = [];
      for (const candidate of queries) {
        const params = new URLSearchParams({
          count: "8",
          format: "json",
          language: options.language?.split("-")[0] ?? "en",
          name: candidate,
        });
        const response = await fetch(`${openMeteoBaseUrl}?${params.toString()}`);
        if (!response.ok) throw new Error("Location search is unavailable.");
        const payload = (await response.json()) as OpenMeteoSearchResponse;
        matches = payload.results ?? [];
        if (matches.length) break;
      }
      return matches.map((result) => {
        const place = openMeteoResultToPlace(result, "PLACE_SEARCH");
        results.set(place.placeId ?? "", place);
        return {
          placeId: place.placeId ?? "",
          primaryText: result.name,
          secondaryText: [result.admin1, result.country].filter(Boolean).join(", "),
        };
      });
    },
    async select(suggestion) {
      const place = results.get(suggestion.placeId);
      if (!place) throw new Error("That place is no longer available. Search again.");
      return place;
    },
  };
}

/** Uses Google when a browser key is configured, otherwise the keyless global fallback. */
export async function createLocationSearchSession(): Promise<LocationSearchSession> {
  if (
    publicConfig.location.provider === "google" &&
    mapsBrowserConfig.enabled &&
    mapsBrowserConfig.browserKey
  ) {
    return createGoogleLocationSearchSession();
  }
  return createOpenMeteoLocationSearchSession();
}

async function reverseOpenMeteoGeocode(
  latitude: number,
  longitude: number,
): Promise<ResolvedPlace> {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    localityLanguage: "en",
  });
  const response = await fetch(`${bigDataCloudReverseUrl}?${params.toString()}`);
  if (!response.ok) throw new Error("Reverse geocoding is unavailable.");
  const result = (await response.json()) as BigDataCloudReverseResponse;
  const city = result.city ?? result.locality;
  const region = result.principalSubdivision;
  const formattedAddress = [result.locality, city, region, result.countryName]
    .filter(Boolean)
    .filter((value, index, values) => values.indexOf(value) === index)
    .join(", ");
  if (!formattedAddress) throw new Error("No address was found for this location.");
  return {
    area: result.locality ?? city,
    city,
    country: result.countryName,
    countryCode: result.countryCode?.toUpperCase(),
    formattedAddress,
    latitude,
    longitude,
    locality: result.locality,
    postalCode: result.postcode,
    provider: "OPEN_METEO",
    region,
    source: "GPS",
    state: region,
    timestamp: Date.now(),
  };
}

export async function reverseGeocode(latitude: number, longitude: number): Promise<ResolvedPlace> {
  if (
    publicConfig.location.provider === "google" &&
    mapsBrowserConfig.enabled &&
    mapsBrowserConfig.browserKey
  ) {
    return reverseGoogleGeocode(latitude, longitude);
  }
  return reverseOpenMeteoGeocode(latitude, longitude);
}

interface GoogleGeocodeResult {
  address_components?: Array<{ long_name: string; short_name?: string; types: string[] }>;
  formatted_address?: string;
  place_id?: string;
}

/** Provider-neutral contract used by the existing location state and UI. */
export const googleLocationProvider: LocationProvider = {
  id:
    publicConfig.location.provider === "google" && mapsBrowserConfig.enabled
      ? "GOOGLE"
      : "OPEN_METEO",
  reverseGeocode,
};
