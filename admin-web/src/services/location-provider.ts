export type LocationProviderId = "GOOGLE" | "OPEN_METEO" | "OTHER";
export type LocationSource = "GPS" | "PLACE_SEARCH" | "MANUAL";

/** Application-owned location shape. Provider response objects must not cross this boundary. */
export interface NormalizedLocation {
  accuracy?: number;
  addressLine1?: string;
  area?: string;
  city?: string;
  country?: string;
  countryCode?: string;
  district?: string;
  formattedAddress?: string;
  latitude?: number;
  locality?: string;
  longitude?: number;
  placeId?: string;
  postalCode?: string;
  provider?: LocationProviderId;
  region?: string;
  source: LocationSource;
  state?: string;
  timestamp: number;
}

export interface LocationSearchOptions {
  language?: string;
  latitude?: number;
  longitude?: number;
  regionCode?: string;
}

export interface LocationProvider {
  readonly id: LocationProviderId;
  geocode?(query: string, options?: LocationSearchOptions): Promise<NormalizedLocation[]>;
  getPlaceDetails?(placeId: string, options?: LocationSearchOptions): Promise<NormalizedLocation>;
  reverseGeocode(latitude: number, longitude: number): Promise<NormalizedLocation>;
  searchPlaces?(query: string, options?: LocationSearchOptions): Promise<NormalizedLocation[]>;
}
