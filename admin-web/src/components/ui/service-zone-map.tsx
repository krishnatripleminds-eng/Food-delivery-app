"use client";

import type { Map as MapLibreMap, Marker as MapLibreMarker } from "maplibre-gl";
import * as maplibregl from "maplibre-gl";
import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import "maplibre-gl/dist/maplibre-gl.css";

import { publicConfig } from "@/config/public-config";
import styles from "./service-zone-map.module.css";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
}

export interface ServiceZoneCoordinate {
  latitude: number;
  longitude: number;
}

export interface ServiceZoneMapData {
  id: string;
  name: string;
  city: string;
  radiusKm: number;
  active: boolean;
  coordinate?: ServiceZoneCoordinate;
  isDemo?: boolean;
}

interface ServiceZoneMapProps {
  zones: ServiceZoneMapData[];
  selectedZoneId?: string;
  onZoneSelect: (zoneId: string) => void;
  onMapClick?: (coordinate: ServiceZoneCoordinate) => void;
  className?: string;
  label?: string;
  height?: number;
  editMode?: boolean;
  editingZoneId?: string;
  onCoordinateSelect?: (zoneId: string, coordinate: ServiceZoneCoordinate) => void;
}

const ZONE_COLORS = {
  ACTIVE: {
    fill: "rgba(33, 134, 83, 0.15)",
    stroke: "#218653",
    strokeWidth: 2,
  },
  INACTIVE: {
    fill: "rgba(124, 134, 125, 0.1)",
    stroke: "#7C867D",
    strokeWidth: 2,
  },
  SELECTED: {
    fill: "rgba(242, 140, 69, 0.25)",
    stroke: "#F28C45",
    strokeWidth: 3,
  },
  EDITING: {
    fill: "rgba(36, 94, 199, 0.2)",
    stroke: "#245EC7",
    strokeWidth: 3,
  },
};

function createCircleGeometry(center: ServiceZoneCoordinate, radiusKm: number, steps = 64) {
  const coordinates: [number, number][] = [];
  const radiusMeters = radiusKm * 1000;
  const earthRadius = 6371000;

  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * 2 * Math.PI;
    const lat = center.latitude + (radiusMeters / earthRadius) * (180 / Math.PI) * Math.sin(angle);
    const lng = center.longitude + (radiusMeters / earthRadius) * (180 / Math.PI) * Math.cos(angle) / Math.cos((center.latitude * Math.PI) / 180);
    coordinates.push([lng, lat]);
  }

  return {
    type: "Feature",
    geometry: {
      type: "Polygon",
      coordinates: [coordinates],
    },
    properties: {},
  };
}

function validCoordinate(coord: ServiceZoneCoordinate | undefined) {
  return Boolean(
    coord &&
      Number.isFinite(coord.latitude) &&
      Number.isFinite(coord.longitude) &&
      coord.latitude >= -90 &&
      coord.latitude <= 90 &&
      coord.longitude >= -180 &&
      coord.longitude <= 180,
  );
}

function createMarkerElement(name: string, isActive: boolean, isSelected: boolean, isDemo: boolean) {
  const element = document.createElement("div");
  const markerClass = `${styles["service-zone-map__marker"]}${isSelected ? ` ${styles["service-zone-map__marker--selected"]}` : ""}${!isActive ? ` ${styles["service-zone-map__marker--inactive"]}` : ""}${isDemo ? ` ${styles["service-zone-map__marker--demo"]}` : ""}`;
  element.className = markerClass;
  element.setAttribute("aria-label", name);
  element.setAttribute("role", "button");
  element.tabIndex = 0;
  element.innerHTML = `
    <span class="${styles["service-zone-map__marker-dot"]}" aria-hidden="true"></span>
    <span class="${styles["service-zone-map__marker-label"]}">${name}</span>
  `;
  return element;
}

export function ServiceZoneMap({
  zones,
  selectedZoneId,
  onZoneSelect,
  onMapClick,
  className,
  label = "Service zones map",
  height = 500,
  editMode = false,
  editingZoneId,
  onCoordinateSelect,
}: ServiceZoneMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRefs = useRef<MapLibreMarker[]>([]);
  const [state, setState] = useState<"LOADING" | "READY" | "ERROR" | "NO_KEY">("LOADING");
  const maptilerKey = publicConfig.maps.maptilerKey;

  const zonesWithCoordinates = useMemo(
    () => zones.filter((zone) => validCoordinate(zone.coordinate)),
    [zones],
  );

  const selectedZone = useMemo(
    () => zones.find((zone) => zone.id === selectedZoneId),
    [zones, selectedZoneId],
  );

  const editingZone = useMemo(
    () => zones.find((zone) => zone.id === editingZoneId),
    [zones, editingZoneId],
  );

  const initializeMap = useCallback(() => {
    if (!containerRef.current) return;

    let active = true;
    const firstZone = zonesWithCoordinates[0];
    const initialCenter: [number, number] = firstZone && validCoordinate(firstZone.coordinate)
      ? [firstZone.coordinate!.longitude, firstZone.coordinate!.latitude]
      : [77.5946, 12.9716]; // Default to Bangalore

    const style = maptilerKey
      ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${encodeURIComponent(maptilerKey)}`
      : {
          version: 8 as const,
          sources: {
            openstreetmap: {
              type: "raster" as const,
              tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
              tileSize: 256,
              attribution: "© OpenStreetMap contributors",
            },
          },
          layers: [{ id: "openstreetmap", type: "raster" as const, source: "openstreetmap" }],
        };

    const map = new maplibregl.Map({
      center: initialCenter,
      container: containerRef.current,
      style,
      zoom: zonesWithCoordinates.length > 0 ? 10 : 5,
    });

    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");

    map.on("load", () => {
      if (!active) return;
      setState("READY");

      if (onMapClick || editMode) {
        map.on("click", (e) => {
          const coordinate = { latitude: e.lngLat.lat, longitude: e.lngLat.lng };
          if (editMode && editingZoneId && onCoordinateSelect) {
            onCoordinateSelect(editingZoneId, coordinate);
          } else if (onMapClick) {
            onMapClick(coordinate);
          }
        });
      }
    });

    map.on("error", () => {
      if (active) setState("ERROR");
    });

    return () => {
      active = false;
      markerRefs.current.forEach((marker) => marker.remove());
      markerRefs.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [maptilerKey, zonesWithCoordinates, editMode, editingZoneId, onCoordinateSelect, onMapClick]);

  useEffect(() => {
    const cleanup = initializeMap();
    return cleanup;
  }, [initializeMap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || state !== "READY") return;

    markerRefs.current.forEach((marker) => marker.remove());
    markerRefs.current = [];

    zonesWithCoordinates.forEach((zone) => {
      if (!validCoordinate(zone.coordinate)) return;

      const isSelected = zone.id === selectedZoneId;
      const isEditing = zone.id === editingZoneId;

      const element = createMarkerElement(zone.name, zone.active, isSelected, zone.isDemo === true);
      element.addEventListener("click", () => onZoneSelect(zone.id));
      element.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onZoneSelect(zone.id);
        }
      });

      const marker = new maplibregl.Marker({ element, anchor: "bottom" })
        .setLngLat([zone.coordinate!.longitude, zone.coordinate!.latitude])
        .addTo(map);

      markerRefs.current.push(marker);
    });

    if (selectedZone?.coordinate && validCoordinate(selectedZone.coordinate)) {
      map.easeTo({
        center: [selectedZone.coordinate.longitude, selectedZone.coordinate.latitude],
        duration: 500,
        zoom: 11,
      });
    }
  }, [zonesWithCoordinates, selectedZoneId, editingZoneId, state, onZoneSelect, selectedZone]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || state !== "READY") return;
    if (!map.isStyleLoaded()) {
      const resumeWhenReady = () => {
        if (map.isStyleLoaded()) setState("READY");
      };
      map.once("idle", resumeWhenReady);
      return () => {
        map.off("idle", resumeWhenReady);
      };
    }

    const sourceId = "service-zone-circles";
    const layerId = "service-zone-circles-layer";
    const selectedSourceId = "selected-service-zone";
    const selectedLayerId = "selected-service-zone-layer";
    const editingSourceId = "editing-service-zone";
    const editingLayerId = "editing-service-zone-layer";

    const removeLayerAndSource = (layer: string, source: string) => {
      if (map.getLayer(layer)) map.removeLayer(layer);
      if (map.getLayer(`${layer}-stroke`)) map.removeLayer(`${layer}-stroke`);
      if (map.getSource(source)) map.removeSource(source);
    };

    const setGeoJsonSource = (id: string, data: unknown) => {
      const update = (source: unknown) => {
        if (source && typeof source === "object" && "setData" in source && typeof source.setData === "function") {
          (source.setData as (nextData: unknown) => void)(data);
          return true;
        }
        return false;
      };

      if (update(map.getSource(id))) return;
      try {
        map.addSource(id, { type: "geojson", data: data as never });
      } catch (error) {
        // React Strict Mode and rapid filter changes can run this effect twice
        // before MapLibre has completed its style mutation. Treat an already
        // registered source as an update rather than a fatal map error.
        if (!String(error).toLowerCase().includes("already exists") || !update(map.getSource(id))) {
          throw error;
        }
      }
    };

    removeLayerAndSource(layerId, sourceId);
    removeLayerAndSource(selectedLayerId, selectedSourceId);
    removeLayerAndSource(editingLayerId, editingSourceId);

    const features = zonesWithCoordinates
      .filter((zone) => zone.id !== selectedZoneId && zone.id !== editingZoneId && validCoordinate(zone.coordinate))
      .map((zone) => {
        const isActive = zone.active;
        return {
          ...createCircleGeometry(zone.coordinate!, zone.radiusKm),
          properties: {
            ...createCircleGeometry(zone.coordinate!, zone.radiusKm).properties,
            zoneId: zone.id,
            isActive,
            fillColor: isActive ? ZONE_COLORS.ACTIVE.fill : ZONE_COLORS.INACTIVE.fill,
            strokeColor: isActive ? ZONE_COLORS.ACTIVE.stroke : ZONE_COLORS.INACTIVE.stroke,
            strokeWidth: isActive ? ZONE_COLORS.ACTIVE.strokeWidth : ZONE_COLORS.INACTIVE.strokeWidth,
          },
        };
      });

    if (features.length > 0) {
      const featureData = { type: "FeatureCollection" as const, features };
      setGeoJsonSource(sourceId, featureData);

      if (!map.getLayer(layerId)) {
        map.addLayer({
          id: layerId,
          type: "fill",
          source: sourceId,
          paint: {
            "fill-color": ["get", "fillColor"],
            "fill-opacity": 0.4,
          },
        });
      }

      if (!map.getLayer(`${layerId}-stroke`)) {
        map.addLayer({
          id: `${layerId}-stroke`,
          type: "line",
          source: sourceId,
          paint: {
            "line-color": ["get", "strokeColor"],
            "line-width": ["get", "strokeWidth"],
          },
        });
      }
    }

    if (selectedZone?.coordinate && validCoordinate(selectedZone.coordinate)) {
      const selectedFeature = createCircleGeometry(selectedZone.coordinate, selectedZone.radiusKm);
      selectedFeature.properties = {
        fillColor: ZONE_COLORS.SELECTED.fill,
        strokeColor: ZONE_COLORS.SELECTED.stroke,
        strokeWidth: ZONE_COLORS.SELECTED.strokeWidth,
      };

      setGeoJsonSource(selectedSourceId, selectedFeature);

      if (!map.getLayer(selectedLayerId)) {
        map.addLayer({
          id: selectedLayerId,
          type: "fill",
          source: selectedSourceId,
          paint: {
            "fill-color": ["get", "fillColor"],
            "fill-opacity": 0.5,
          },
        });
      }

      if (!map.getLayer(`${selectedLayerId}-stroke`)) {
        map.addLayer({
          id: `${selectedLayerId}-stroke`,
          type: "line",
          source: selectedSourceId,
          paint: {
            "line-color": ["get", "strokeColor"],
            "line-width": ["get", "strokeWidth"],
          },
        });
      }
    }

    if (editMode && editingZone?.coordinate && validCoordinate(editingZone.coordinate)) {
      const editingFeature = createCircleGeometry(editingZone.coordinate, editingZone.radiusKm);
      editingFeature.properties = {
        fillColor: ZONE_COLORS.EDITING.fill,
        strokeColor: ZONE_COLORS.EDITING.stroke,
        strokeWidth: ZONE_COLORS.EDITING.strokeWidth,
      };

      setGeoJsonSource(editingSourceId, editingFeature);

      if (!map.getLayer(editingLayerId)) {
        map.addLayer({
          id: editingLayerId,
          type: "fill",
          source: editingSourceId,
          paint: {
            "fill-color": ["get", "fillColor"],
            "fill-opacity": 0.3,
          },
        });
      }

      if (!map.getLayer(`${editingLayerId}-stroke`)) {
        map.addLayer({
          id: `${editingLayerId}-stroke`,
          type: "line",
          source: editingSourceId,
          paint: {
            "line-color": ["get", "strokeColor"],
            "line-width": ["get", "strokeWidth"],
            "line-dasharray": [8, 4],
          },
        });
      }
    }

    if (zonesWithCoordinates.length > 1 && !selectedZone) {
      const bounds = new maplibregl.LngLatBounds();
      zonesWithCoordinates.forEach((zone) => {
        if (validCoordinate(zone.coordinate)) {
          bounds.extend([zone.coordinate!.longitude, zone.coordinate!.latitude]);
        }
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 12, duration: 0 });
    }
  }, [zonesWithCoordinates, selectedZoneId, editingZoneId, editMode, selectedZone, editingZone, state]);

  const recenter = useCallback(() => {
    const map = mapRef.current;
    if (!map || !zonesWithCoordinates.length) return;

    if (selectedZone?.coordinate && validCoordinate(selectedZone.coordinate)) {
      map.easeTo({
        center: [selectedZone.coordinate.longitude, selectedZone.coordinate.latitude],
        duration: 350,
        zoom: 11,
      });
    } else if (zonesWithCoordinates.length > 1) {
      const bounds = new maplibregl.LngLatBounds();
      zonesWithCoordinates.forEach((zone) => {
        if (validCoordinate(zone.coordinate)) {
          bounds.extend([zone.coordinate!.longitude, zone.coordinate!.latitude]);
        }
      });
      map.fitBounds(bounds, { padding: 64, maxZoom: 12, duration: 350 });
    } else if (zonesWithCoordinates.length === 1) {
      const zone = zonesWithCoordinates[0];
      if (zone && validCoordinate(zone.coordinate)) {
        map.easeTo({
          center: [zone.coordinate!.longitude, zone.coordinate!.latitude],
          duration: 350,
          zoom: 11,
        });
      }
    }
  }, [zonesWithCoordinates, selectedZone]);

  const message = state === "ERROR" ? "Map unavailable" : state === "LOADING" ? "Loading map…" : null;

  const messageDetail =
    state === "ERROR"
        ? "The map provider could not be reached. Zone data remains available in the table."
        : "Preparing map data…";

  const zonesWithCoordsCount = zonesWithCoordinates.length;
  const zonesTotalCount = zones.length;

  return (
    <section aria-label={label} className={`${styles["service-zone-map"]} ${className ?? ""}`} style={{ height }}>
      <div
        aria-label={label}
        className={styles["service-zone-map__canvas"]}
        ref={containerRef}
        role="application"
        style={{ width: "100%", height: "100%" }}
      />
      {message ? (
        <div className={styles["service-zone-map__state"]} role="status">
          <strong>{message}</strong>
          <span>{messageDetail}</span>
        </div>
      ) : null}
      {state === "READY" && (
        <>
          <div className={styles["service-zone-map__legend"]}>
            <span className={`${styles["service-zone-map__legend-item"]} ${styles["service-zone-map__legend-item--active"]}`} aria-hidden="true">
              <span className={styles["service-zone-map__legend-swatch"]}></span> Active
            </span>
            <span className={`${styles["service-zone-map__legend-item"]} ${styles["service-zone-map__legend-item--inactive"]}`} aria-hidden="true">
              <span className={styles["service-zone-map__legend-swatch"]}></span> Inactive
            </span>
            {selectedZoneId && (
              <span className={`${styles["service-zone-map__legend-item"]} ${styles["service-zone-map__legend-item--selected"]}`} aria-hidden="true">
                <span className={styles["service-zone-map__legend-swatch"]}></span> Selected
              </span>
            )}
            {editMode && (
              <span className={`${styles["service-zone-map__legend-item"]} ${styles["service-zone-map__legend-item--editing"]}`} aria-hidden="true">
                <span className={styles["service-zone-map__legend-swatch"]}></span> Editing
              </span>
            )}
          </div>
          {zonesWithCoordsCount > 0 && (
            <button
              aria-label="Recenter map to show all zones"
              className={styles["service-zone-map__recenter"]}
              onClick={recenter}
              type="button"
            >
              Recenter ({zonesWithCoordsCount}/{zonesTotalCount} zones)
            </button>
          )}
          <small className={styles["service-zone-map__attribution"]}>
            {maptilerKey ? "© MapTiler © OpenStreetMap contributors" : "© OpenStreetMap contributors"}
          </small>
        </>
      )}
    </section>
  );
}
