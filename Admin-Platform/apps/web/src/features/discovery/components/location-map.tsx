"use client";

import { useEffect, useRef } from "react";
import { loadGoogleMaps } from "@/services/maps-service";

interface LocationMapProps {
  latitude: number;
  longitude: number;
  className?: string;
}

type MapsWindow = Window & {
  google?: {
    maps?: {
      Map?: new (element: HTMLElement, options: object) => { setCenter: (center: object) => void };
      Marker?: new (options: object) => unknown;
    };
  };
};

export function LocationMap({ latitude, longitude, className }: LocationMapProps) {
  const elementRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void loadGoogleMaps()
      .then(() => {
        if (!active || !elementRef.current) return;
        const maps = (window as MapsWindow).google?.maps;
        if (!maps?.Map || !maps.Marker) return;
        const center = { lat: latitude, lng: longitude };
        const map = new maps.Map(elementRef.current, { center, disableDefaultUI: true, zoom: 15 });
        new maps.Marker({ map, position: center });
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [latitude, longitude]);

  return (
    <div
      aria-label="Selected location map"
      className={className ?? "location-map"}
      ref={elementRef}
      role="img"
    />
  );
}
