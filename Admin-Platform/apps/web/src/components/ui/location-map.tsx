"use client";

import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "@/services/maps-service";

export interface LocationMapCenter {
  latitude: number;
  longitude: number;
}

interface GoogleMapInstance {
  setCenter: (center: { lat: number; lng: number }) => void;
  setZoom: (zoom: number) => void;
}

interface GoogleMapsRuntime {
  maps?: {
    Map?: new (element: HTMLElement, options: object) => GoogleMapInstance;
  };
}

type GoogleMapsWindow = Window & { google?: GoogleMapsRuntime };

interface LocationMapProps {
  center: LocationMapCenter;
  className?: string;
  label?: string;
  zoom?: number;
}

/** A provider-neutral map surface. It stays inert until a browser Maps key is configured. */
export function LocationMap({
  center,
  className,
  label = "Selected location map",
  zoom = 14,
}: LocationMapProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GoogleMapInstance | null>(null);
  const [available, setAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    const mapCenter = { lat: center.latitude, lng: center.longitude };
    if (mapRef.current) {
      mapRef.current.setCenter(mapCenter);
      mapRef.current.setZoom(zoom);
      return () => {
        active = false;
      };
    }
    if (!elementRef.current) return undefined;

    void loadGoogleMaps()
      .then(() => {
        if (!active || !elementRef.current) return;
        const maps = (window as GoogleMapsWindow).google?.maps;
        if (!maps?.Map) {
          setAvailable(false);
          return;
        }
        mapRef.current = new maps.Map(elementRef.current, {
          center: mapCenter,
          disableDefaultUI: true,
          zoom,
        });
      })
      .catch(() => {
        if (active) setAvailable(false);
      });

    return () => {
      active = false;
    };
  }, [center.latitude, center.longitude, zoom]);

  return (
    <div
      aria-label={label}
      className={className}
      data-map-provider="google"
      ref={elementRef}
      role="img"
    >
      {!available ? <span className="sr-only">Map preview is unavailable.</span> : null}
    </div>
  );
}
