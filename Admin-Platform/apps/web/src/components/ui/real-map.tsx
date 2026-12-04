"use client";

import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import { useEffect, useMemo, useRef, useState } from "react";
import "maplibre-gl/dist/maplibre-gl.css";
import { publicConfig } from "@/config/public-config";

// Keep the worker on the same origin so Next.js/Turbopack does not generate
// an invalid blob URL in development or production builds.
if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}

export interface RealMapCoordinate {
  latitude: number;
  longitude: number;
}

export type RealMapMarkerKind = "RESTAURANT" | "CUSTOMER" | "COURIER";

export interface RealMapMarker {
  coordinate: RealMapCoordinate;
  id: string;
  isDemo?: boolean;
  kind: RealMapMarkerKind;
  label: string;
}

export interface RealMapRoute {
  coordinates: Array<[number, number]>;
}

interface RealMapProps {
  center?: RealMapCoordinate;
  className?: string;
  label?: string;
  markers: RealMapMarker[];
  route?: RealMapRoute;
  zoom?: number;
}

type MapState = "LOADING" | "READY" | "ERROR";

const markerPath: Record<RealMapMarkerKind, string> = {
  RESTAURANT: "M7 3v7M4 3v4a3 3 0 0 0 6 0V3M7 10v11M17 3v18M17 3c-2 2-3 5-3 8h3",
  CUSTOMER: "M3.5 10 12 3l8.5 7M5.5 9v11h13V9M9 20v-6h6v6",
  COURIER: "M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 18h.1M18 18h.1",
};

export function isValidRealMapCoordinate(coordinate: RealMapCoordinate | undefined) {
  return Boolean(
    coordinate &&
      Number.isFinite(coordinate.latitude) &&
      Number.isFinite(coordinate.longitude) &&
      coordinate.latitude >= -90 &&
      coordinate.latitude <= 90 &&
      coordinate.longitude >= -180 &&
      coordinate.longitude <= 180,
  );
}

export function getRealMapStyle(maptilerKey?: string) {
  return maptilerKey
    ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(maptilerKey)}`
    : {
        version: 8 as const,
        sources: {
          osm: {
            attribution: "© OpenStreetMap contributors",
            tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
            tileSize: 256,
            type: "raster" as const,
          },
        },
        layers: [{ id: "osm", source: "osm", type: "raster" as const }],
      };
}

function createMarkerElement(marker: RealMapMarker) {
  const element = document.createElement("div");
  element.className = `real-map__marker real-map__marker--${marker.kind.toLocaleLowerCase()}${marker.isDemo ? " real-map__marker--demo" : ""}`;
  element.setAttribute("aria-label", marker.label);
  element.setAttribute("role", "img");
  element.title = marker.label;
  element.tabIndex = 0;
  element.style.alignItems = "center";
  element.style.background = "#FFF9F2";
  element.style.border = "2px solid #C9EE62";
  element.style.borderRadius = "50%";
  element.style.boxShadow = "0 2px 8px rgba(23, 33, 28, 0.18)";
  element.style.display = "flex";
  element.style.height = "36px";
  element.style.justifyContent = "center";
  element.style.width = "36px";
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("aria-hidden", "true");
  icon.setAttribute("fill", "none");
  icon.setAttribute("height", "20");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.setAttribute("width", "20");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", markerPath[marker.kind]);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "#145C41");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("stroke-width", "1.8");
  icon.append(path);
  element.replaceChildren(icon);
  return element;
}

export function RealMap({
  center,
  className,
  label = "Interactive location map",
  markers,
  route,
  zoom = 13,
}: RealMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRefs = useRef<MapLibreMarker[]>([]);
  const [state, setState] = useState<MapState>("LOADING");
  const maptilerKey = publicConfig.maps.maptilerKey;
  const availableMarkers = useMemo(
    () => markers.filter((marker) => isValidRealMapCoordinate(marker.coordinate)),
    [markers],
  );
  const initialCenterRef = useRef(center);
  const initialZoomRef = useRef(zoom);
  const initialHasMarkersRef = useRef(availableMarkers.length > 0);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    let active = true;
    const style = getRealMapStyle(maptilerKey);
    const map = new maplibregl.Map({
      center: [initialCenterRef.current?.longitude ?? 0, initialCenterRef.current?.latitude ?? 0],
      container: containerRef.current,
      style,
      zoom: initialHasMarkersRef.current ? initialZoomRef.current : 1.5,
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    map.on("load", () => {
      if (!active) return;
      setState("READY");
    });
    map.on("error", () => {
      if (active) setState("ERROR");
    });

    return () => {
      active = false;
      markerRefs.current.forEach((marker) => {
        marker.remove();
      });
      markerRefs.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [maptilerKey]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || state !== "READY") return;
    markerRefs.current.forEach((marker) => {
      marker.remove();
    });
    markerRefs.current = availableMarkers.map((marker) =>
      new maplibregl.Marker({ element: createMarkerElement(marker), anchor: "bottom" })
        .setLngLat([marker.coordinate.longitude, marker.coordinate.latitude])
        .addTo(map),
    );

    if (availableMarkers.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      availableMarkers.forEach((marker) => {
        bounds.extend([marker.coordinate.longitude, marker.coordinate.latitude]);
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 15, duration: 0 });
    } else if (availableMarkers.length === 1) {
      const [onlyMarker] = availableMarkers;
      if (!onlyMarker) return;
      map.setCenter([onlyMarker.coordinate.longitude, onlyMarker.coordinate.latitude]);
      map.setZoom(zoom);
    }

    if (map.getSource("real-route")) map.removeLayer("real-route");
    if (map.getSource("real-route")) map.removeSource("real-route");
    if (route?.coordinates && route.coordinates.length > 1) {
      map.addSource("real-route", {
        data: {
          geometry: { coordinates: route.coordinates, type: "LineString" },
          properties: {},
          type: "Feature",
        },
        type: "geojson",
      });
      map.addLayer({
        id: "real-route",
        paint: { "line-color": "#126b4f", "line-opacity": 0.85, "line-width": 4 },
        source: "real-route",
        type: "line",
      });
    }
  }, [availableMarkers, route, state, zoom]);

  function recenter() {
    const map = mapRef.current;
    if (!map || !availableMarkers.length) return;
    if (availableMarkers.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      availableMarkers.forEach((marker) => {
        bounds.extend([marker.coordinate.longitude, marker.coordinate.latitude]);
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 15, duration: 350 });
    } else {
      const marker = availableMarkers[0];
      if (!marker) return;
      map.easeTo({
        center: [marker.coordinate.longitude, marker.coordinate.latitude],
        duration: 350,
        zoom,
      });
    }
  }

  const message =
    state === "ERROR"
        ? "Map unavailable"
        : state === "LOADING"
          ? "Loading map…"
          : null;

  return (
    <section aria-label={label} className={className ?? "real-map"}>
      <div aria-label={label} className="real-map__canvas" ref={containerRef} role="application" />
      {message ? (
        <div className="real-map__state" role="status">
          <strong>{message}</strong>
          <span>
            {state === "ERROR"
                ? "The map provider could not be reached. Location details remain available below."
                : "Preparing real map data…"}
          </span>
        </div>
      ) : null}
      {state === "ERROR" ? (
        <div className="real-map__fallback" role="img" aria-label="Map preview unavailable">
          <span className="real-map__fallback-grid" aria-hidden="true" />
          <span className="real-map__fallback-copy">
            <strong>Live map preview</strong>
            <small>Courier locations will appear here when the map provider reconnects.</small>
          </span>
        </div>
      ) : null}
      {state === "READY" && availableMarkers.length ? (
        <button
          aria-label="Recenter map"
          className="real-map__recenter"
          onClick={recenter}
          type="button"
        >
          Recenter
        </button>
      ) : null}
      {state === "READY" ? (
        <small className="real-map__attribution">
          {maptilerKey ? "© MapTiler © OpenStreetMap contributors" : "© OpenStreetMap contributors"}
        </small>
      ) : null}
    </section>
  );
}
