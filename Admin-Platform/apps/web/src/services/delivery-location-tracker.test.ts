import { describe, expect, it, vi } from "vitest";
import {
  coordinateDistanceMetres,
  geolocationErrorType,
  positionToDeliveryLocation,
  shouldSendDeliveryLocation,
  watchDeliveryLocation,
} from "@/services/delivery-location-tracker";

function position(latitude = 12.9716, longitude = 77.5946): GeolocationPosition {
  return {
    coords: {
      accuracy: 9,
      altitude: null,
      altitudeAccuracy: null,
      heading: 180,
      latitude,
      longitude,
      speed: 4,
      toJSON: () => ({}),
    },
    timestamp: Date.parse("2026-10-08T10:00:00.000Z"),
    toJSON: () => ({}),
  };
}

describe("delivery location tracker", () => {
  it("converts only real GeolocationPosition fields into an API update", () => {
    const update = positionToDeliveryLocation(position());
    expect(update).toMatchObject({
      latitude: 12.9716,
      longitude: 77.5946,
      accuracy: 9,
      heading: 180,
      speed: 4,
      recordedAt: "2026-10-08T10:00:00.000Z",
    });
  });

  it("throttles rapid events and suppresses GPS noise", () => {
    const previous = { latitude: 12.9716, longitude: 77.5946, sentAt: 1_000 };
    expect(
      shouldSendDeliveryLocation(previous, { latitude: 12.972, longitude: 77.595 }, 10_000),
    ).toBe(false);
    expect(
      shouldSendDeliveryLocation(previous, { latitude: 12.97161, longitude: 77.59461 }, 20_000),
    ).toBe(false);
    expect(
      shouldSendDeliveryLocation(previous, { latitude: 12.972, longitude: 77.595 }, 20_000),
    ).toBe(true);
  });

  it("forces a periodic refresh even when the courier is stationary", () => {
    expect(
      shouldSendDeliveryLocation(
        { latitude: 12.9716, longitude: 77.5946, sentAt: 0 },
        { latitude: 12.9716, longitude: 77.5946 },
        60_000,
      ),
    ).toBe(true);
  });

  it("maps browser permission and sensor failures to honest states", () => {
    expect(geolocationErrorType({ code: 1 })).toBe("DENIED");
    expect(geolocationErrorType({ code: 2 })).toBe("UNAVAILABLE");
    expect(geolocationErrorType({ code: 3 })).toBe("TIMEOUT");
    expect(geolocationErrorType({ code: 99 })).toBe("ERROR");
  });

  it("starts and stops the browser watcher with production-safe options", () => {
    const clearWatch = vi.fn();
    const watchPosition = vi.fn(() => 42);
    const geolocation = { clearWatch, watchPosition } as unknown as Geolocation;
    const stop = watchDeliveryLocation(geolocation, vi.fn(), vi.fn());
    expect(watchPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function), {
      enableHighAccuracy: true,
      maximumAge: 5_000,
      timeout: 20_000,
    });
    stop();
    expect(clearWatch).toHaveBeenCalledWith(42);
  });

  it("calculates physical separation without fabricating a route", () => {
    expect(
      coordinateDistanceMetres(
        { latitude: 12.9716, longitude: 77.5946 },
        { latitude: 12.9726, longitude: 77.5946 },
      ),
    ).toBeGreaterThan(100);
  });
});
