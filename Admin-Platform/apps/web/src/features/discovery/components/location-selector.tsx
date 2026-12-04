import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CompassIcon, LocationIcon } from "@/components/ui/icons";
import { mapsBrowserConfig } from "@/config/maps-browser";
import {
  createLocationSearchSession,
  type LocationSearchSession,
  type PlaceSuggestion,
} from "@/services/maps-service";
import { useCustomerLocation } from "@/state/customer-location";

interface LocationSelectorProps {
  value: string;
  onChange: (value: string) => void;
  compact?: boolean;
}

const knownLocations = [
  "Indiranagar, Bengaluru",
  "Koramangala, Bengaluru",
  "MG Road, Bengaluru",
  "HSR Layout, Bengaluru",
  "Jayanagar, Bengaluru",
  "New York City, United States",
  "Gurugram, India",
  "London, United Kingdom",
  "Tokyo, Japan",
  "Singapore",
  "Sydney, Australia",
  "Dubai, United Arab Emirates",
  "Shanghai, China",
  "Beijing, China",
  "Location unavailable",
];

export function LocationSelector({ value, onChange, compact = false }: LocationSelectorProps) {
  const {
    error,
    location,
    requestCurrentLocation,
    setManualLocation,
    setResolvedLocation,
    status,
  } = useCustomerLocation();
  const placesInputRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDetailsElement>(null);
  const placesSessionRef = useRef<LocationSearchSession | null>(null);
  const [placesError, setPlacesError] = useState("");
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
  const [placesReady, setPlacesReady] = useState(false);
  const [manualSearch, setManualSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const isRequesting = status === "REQUESTING";
  const displayValue = location?.formattedAddress || location?.label || (status === "REQUESTING" ? "Locating…" : "Current location");
  const manualSuggestions = knownLocations.filter((location) =>
    location.toLocaleLowerCase().includes(manualSearch.trim().toLocaleLowerCase()),
  );

  useEffect(() => {
    const closePicker = () => {
      if (pickerRef.current) pickerRef.current.open = false;
    };
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target as Node)) closePicker();
    };
    document.addEventListener("click", closeOnOutsideClick);
    window.addEventListener("scroll", closePicker, true);
    return () => {
      document.removeEventListener("click", closeOnOutsideClick);
      window.removeEventListener("scroll", closePicker, true);
    };
  }, []);

  function commitManualSearch() {
    const label = manualSearch.trim();
    if (!label) return;
    setManualLocation(label);
    onChange(label);
    setManualSearch("");
    setHasSearched(false);
    setPlacesError("");
  }

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  async function openPlaces() {
    if (!placesInputRef.current || placesReady) return;
    setPlacesError("");
    try {
      placesSessionRef.current = await createLocationSearchSession();
      setPlacesReady(true);
    } catch {
      const message = "Search is unavailable right now. Choose a location manually.";
      setPlacesError(message);
      if (mapsBrowserConfig.enabled && mapsBrowserConfig.browserKey) toast.error(message);
    }
  }

  useEffect(() => {
    const query = manualSearch.trim();
    if (!placesReady || !placesSessionRef.current || query.length < 2) {
      setPlaceSuggestions([]);
      setIsSearching(false);
      setHasSearched(false);
      return;
    }
    let active = true;
    setIsSearching(true);
    setPlacesError("");
    const timer = window.setTimeout(() => {
      void placesSessionRef.current
        ?.search(query, {
          language: typeof navigator !== "undefined" ? navigator.language : undefined,
          latitude: location?.latitude,
          longitude: location?.longitude,
        })
        .then((suggestions) => {
          if (!active) return;
          setPlaceSuggestions(suggestions);
          setHasSearched(true);
        })
        .catch(() => {
          if (!active) return;
          setPlaceSuggestions([]);
          setHasSearched(true);
          setPlacesError("Search is unavailable right now. You can enter this location manually.");
        })
        .finally(() => {
          if (active) setIsSearching(false);
        });
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [location?.latitude, location?.longitude, manualSearch, placesReady]);

  async function selectPlace(suggestion: PlaceSuggestion) {
    try {
      const place = await placesSessionRef.current?.select(suggestion);
      if (!place) return;
      setResolvedLocation(place);
      onChange(place.formattedAddress || (place.area && place.city ? `${place.area}, ${place.city}` : "Selected location"));
      setManualSearch("");
      setPlaceSuggestions([]);
      setHasSearched(false);
      if (pickerRef.current) pickerRef.current.open = false;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "That place could not be selected.");
    }
  }
  return (
    <div className={compact ? "location-select location-select--compact" : "location-select"}>
      <span className="sr-only">Delivery location</span>
      <LocationIcon className="location-select__icon" />
      <span className="location-select__text">
        <span className="location-select__label">Deliver to</span>
        <button
          aria-label="Use current location"
          className="location-select__value"
          disabled={isRequesting}
          onClick={() => {
            if (pickerRef.current) pickerRef.current.open = false;
            void requestCurrentLocation().then((nextLocation) => {
              if (nextLocation) onChange(nextLocation.formattedAddress || nextLocation.label);
            });
          }}
          type="button"
        >
          {displayValue}
        </button>
      </span>
      <details className="location-picker" ref={pickerRef}>
        <summary aria-label="Change delivery location">
          <CompassIcon />
          <span className="sr-only">Change location</span>
        </summary>
        <div className="location-picker__panel">
          {location || displayValue ? (
            <div className="location-picker__selected" role="status">
              <strong>{location?.locality ?? location?.area ?? displayValue}</strong>
              <span>
                {[
                  location?.city,
                  location?.region ?? location?.state,
                  location?.country,
                  location?.postalCode,
                ]
                  .filter((part, index, parts) => part && parts.indexOf(part) === index)
                  .join(" · ")}
              </span>
              <small>{location?.formattedAddress ?? displayValue}</small>
            </div>
          ) : null}
          <button
            className="location-select__current"
            disabled={isRequesting || status === "DENIED"}
            onClick={() => {
              void requestCurrentLocation().then((nextLocation) => {
                if (nextLocation) onChange(nextLocation.formattedAddress || nextLocation.label);
              });
            }}
            type="button"
          >
            {isRequesting
              ? "Finding your location…"
              : location?.source === "GPS" && status === "GRANTED"
                ? "Location found"
                : status === "DENIED"
                  ? "Location access unavailable"
                  : status === "TIMEOUT"
                    ? "Try location again"
                    : status === "UNAVAILABLE" || status === "ERROR"
                      ? "Unable to find location"
                      : "Use my current location"}
          </button>
          {error ? (
            <p className="location-picker__message location-picker__message--error" role="status">
              {error}
            </p>
          ) : null}
          <div className="location-picker__search">
            <input
              aria-busy={isSearching}
              aria-label="Search for area, street or landmark"
              onChange={(event) => setManualSearch(event.target.value)}
              onFocus={() => void openPlaces()}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  commitManualSearch();
                }
              }}
              placeholder="Search area, street or landmark"
              ref={placesInputRef}
              value={manualSearch}
            />
            {manualSearch ? (
              <button
                aria-label="Clear location search"
                className="location-picker__clear"
                onClick={() => {
                  setManualSearch("");
                  setPlaceSuggestions([]);
                  setHasSearched(false);
                }}
                type="button"
              >
                ×
              </button>
            ) : null}
          </div>
          {isSearching ? (
            <span className="location-picker__message" role="status">
              Searching locations…
            </span>
          ) : null}
          {manualSearch && placesReady && placeSuggestions.length ? (
            <ul aria-label="Location suggestions" className="location-picker__suggestions">
              {placeSuggestions.map((suggestion) => (
                <li key={suggestion.placeId}>
                  <button onClick={() => void selectPlace(suggestion)} type="button">
                    <strong>{suggestion.primaryText}</strong>
                    {suggestion.secondaryText ? ` ${suggestion.secondaryText}` : ""}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          {manualSearch && (!placesReady || placesError) ? (
            <ul aria-label="Manual location suggestions" className="location-picker__suggestions">
              {manualSuggestions.map((suggestion) => (
                <li key={suggestion}>
                  <button
                    onClick={() => {
                      setManualLocation(suggestion);
                      onChange(suggestion);
                      setManualSearch("");
                      setHasSearched(false);
                      setPlacesError("");
                    }}
                    type="button"
                  >
                    {suggestion}
                  </button>
                </li>
              ))}
              {!placesReady && !manualSuggestions.includes(manualSearch.trim()) ? (
                <li>
                  <button onClick={commitManualSearch} type="button">
                    Use “{manualSearch.trim()}”
                  </button>
                </li>
              ) : null}
            </ul>
          ) : null}
          {manualSearch.trim().length >= 2 &&
          placesReady &&
          !isSearching &&
          hasSearched &&
          !placeSuggestions.length &&
          !placesError ? (
            <p className="location-picker__message" role="status">
              No locations found. Try another search or use current location.
            </p>
          ) : null}
          {placesError ? (
            <p className="location-picker__message location-picker__message--error" role="status">
              {placesError}
            </p>
          ) : null}
          {!mapsBrowserConfig.enabled || !mapsBrowserConfig.browserKey ? (
            <small className="location-picker__attribution">
              Location data by Open-Meteo and GeoNames
            </small>
          ) : null}
        </div>
      </details>
    </div>
  );
}
