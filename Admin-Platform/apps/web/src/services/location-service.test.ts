import { describe, expect, it } from "vitest";
import { locationFromPosition, manualLocation } from "@/services/location-service";
import { placeResultToResolvedPlace } from "@/services/maps-service";

describe("customer location value objects", () => {
  it("keeps GPS metadata while using a safe display label", () => {
    const location = locationFromPosition({
      coords: {
        accuracy: 12,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        latitude: 12.9716,
        longitude: 77.5946,
        speed: null,
        toJSON: () => ({}),
      },
      timestamp: 123,
      toJSON: () => ({}),
    });

    expect(location).toEqual({
      accuracy: 12,
      label: "Current location",
      latitude: 12.9716,
      longitude: 77.5946,
      source: "GPS",
      timestamp: 123,
    });
  });

  it("represents manual selection without fabricated coordinates", () => {
    expect(manualLocation("Koramangala, Bengaluru")).toMatchObject({
      label: "Koramangala, Bengaluru",
      source: "MANUAL",
    });
    expect(manualLocation("Koramangala, Bengaluru")).not.toHaveProperty("latitude");
  });

  it("normalizes a selected place without exposing raw coordinates in the label", () => {
    const place = placeResultToResolvedPlace({
      address_components: [
        { long_name: "12", types: ["street_number"] },
        { long_name: "1st Main Road", types: ["route"] },
        { long_name: "Indiranagar", types: ["sublocality_level_1"] },
        { long_name: "Bengaluru", types: ["locality"] },
        { long_name: "Karnataka", types: ["administrative_area_level_1"] },
        { long_name: "India", short_name: "IN", types: ["country"] },
        { long_name: "560038", types: ["postal_code"] },
      ],
      formatted_address: "Indiranagar, Bengaluru, Karnataka, India",
      geometry: { location: { lat: () => 12.9716, lng: () => 77.6412 } },
      place_id: "demo-place-id",
    });

    expect(place).toMatchObject({
      addressLine1: "12 1st Main Road",
      area: "Indiranagar",
      city: "Bengaluru",
      formattedAddress: "Indiranagar, Bengaluru, Karnataka, India",
      latitude: 12.9716,
      longitude: 77.6412,
      placeId: "demo-place-id",
      state: "Karnataka",
      country: "India",
      countryCode: "IN",
      postalCode: "560038",
      provider: "GOOGLE",
      source: "PLACE_SEARCH",
    });
  });
});
