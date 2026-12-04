import { describe, expect, it } from "vitest";
import { shouldShowDeliveryMapDemo } from "./delivery-monitoring";

describe("delivery monitoring demo isolation", () => {
  it("only enables illustrative markers after an empty successful response", () => {
    expect(
      shouldShowDeliveryMapDemo({
        appEnv: "development",
        enabled: true,
        dataLoaded: true,
        hasLiveRecords: false,
        hasError: false,
      }),
    ).toBe(true);
  });

  it("never replaces live records or an API failure with demo data", () => {
    for (const input of [
      { appEnv: "development", enabled: true, dataLoaded: true, hasLiveRecords: true, hasError: false },
      { appEnv: "development", enabled: true, dataLoaded: true, hasLiveRecords: false, hasError: true },
      { appEnv: "production", enabled: true, dataLoaded: true, hasLiveRecords: false, hasError: false },
      { appEnv: "development", enabled: false, dataLoaded: true, hasLiveRecords: false, hasError: false },
    ]) {
      expect(shouldShowDeliveryMapDemo(input)).toBe(false);
    }
  });
});
