import { RealMap, type RealMapMarker } from "@/components/ui/real-map";
import type { DeliveryLocation } from "@/types/order";

function hasCoordinate(point: { latitude: number; longitude: number } | undefined) {
  return Boolean(point && Number.isFinite(point.latitude) && Number.isFinite(point.longitude));
}

export function TrackingMap({ location }: { location: DeliveryLocation }) {
  const markers: RealMapMarker[] = [];
  if (
    location.freshness === "LIVE" &&
    typeof location.latitude === "number" &&
    typeof location.longitude === "number" &&
    hasCoordinate({ latitude: location.latitude, longitude: location.longitude })
  ) {
    markers.push({
      coordinate: { latitude: location.latitude, longitude: location.longitude },
      id: "courier",
      kind: "COURIER",
      label: "Current delivery location",
    });
  }

  if (!markers.length) {
    return (
      <section className="tracking-map tracking-map--unavailable" aria-live="polite">
        <strong>
          {location.freshness === "STALE"
            ? "Location is temporarily unavailable"
            : "Courier location is not available yet"}
        </strong>
        <span>
          {location.freshness === "STALE"
            ? "The last update is no longer recent enough to display as a current position."
            : "The map will appear after the assigned courier shares a recent device location."}
        </span>
      </section>
    );
  }

  return (
    <figure className="tracking-map">
      <RealMap
        center={markers[0]?.coordinate}
        label="Interactive order tracking map"
        markers={markers}
      />
      <figcaption>
        <strong>Live map</strong>
        <span>The courier marker comes from a recent authorized device location.</span>
        <small>No route or movement is estimated when the device has not reported it.</small>
      </figcaption>
    </figure>
  );
}
