import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import {
  assertLocationUpdateEligible,
  locationFreshness,
  parseDeliveryLocation,
} from "./delivery-location.domain";

const now = new Date("2026-10-08T10:00:00.000Z");
const valid = {
  requestId: "11111111-1111-4111-8111-111111111111",
  latitude: 12.9716,
  longitude: 77.5946,
  accuracy: 12,
  heading: 180,
  speed: 8,
  recordedAt: now.toISOString(),
};

describe("delivery location domain", () => {
  it("accepts finite coordinates and optional sensor metadata", () => {
    expect(parseDeliveryLocation(valid, now)).toMatchObject({
      latitude: 12.9716,
      longitude: 77.5946,
      accuracy: 12,
    });
  });

  it.each([
    [{ ...valid, latitude: 91 }, "latitude"],
    [{ ...valid, longitude: -181 }, "longitude"],
    [{ ...valid, accuracy: -1 }, "accuracy"],
    [{ ...valid, heading: 361 }, "heading"],
    [{ ...valid, speed: 151 }, "speed"],
  ])("rejects malformed coordinate data", (value) => {
    expect(() => parseDeliveryLocation(value, now)).toThrow(BadRequestException);
  });

  it("rejects stale and future device timestamps", () => {
    expect(() =>
      parseDeliveryLocation({ ...valid, recordedAt: "2026-10-08T09:57:00.000Z" }, now),
    ).toThrow("too old");
    expect(() =>
      parseDeliveryLocation({ ...valid, recordedAt: "2026-10-08T10:01:00.000Z" }, now),
    ).toThrow("future");
  });

  it.each(["PICKED_UP", "OUT_FOR_DELIVERY"] as const)("allows updates during %s", (status) =>
    expect(() => assertLocationUpdateEligible(status)).not.toThrow(),
  );

  it.each(["AVAILABLE", "ASSIGNED", "DELIVERED"] as const)("rejects updates during %s", (status) =>
    expect(() => assertLocationUpdateEligible(status)).toThrow(ConflictException),
  );

  it("distinguishes live, stale, and unavailable locations", () => {
    expect(locationFreshness(new Date("2026-10-08T09:59:30.000Z"), now)).toBe("LIVE");
    expect(locationFreshness(new Date("2026-10-08T09:58:00.000Z"), now)).toBe("STALE");
    expect(locationFreshness(null, now)).toBe("UNAVAILABLE");
  });
});
