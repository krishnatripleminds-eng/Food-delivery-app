import { describe, expect, it } from "vitest";
import { getRealMapStyle, isValidRealMapCoordinate } from "./real-map";

describe("RealMap provider and coordinate safeguards", () => {
  it("uses the configured MapTiler style when a key is present", () => {
    expect(getRealMapStyle("test-key")).toBe(
      "https://api.maptiler.com/maps/streets-v2/style.json?key=test-key",
    );
  });

  it("uses an attributed keyless OSM raster style without a key", () => {
    const style = getRealMapStyle();
    expect(typeof style).toBe("object");
    if (typeof style === "string") return;
    expect(style.sources.osm).toMatchObject({
      attribution: "© OpenStreetMap contributors",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      type: "raster",
    });
  });

  it("rejects missing and out-of-range coordinates", () => {
    expect(isValidRealMapCoordinate(undefined)).toBe(false);
    expect(isValidRealMapCoordinate({ latitude: 91, longitude: 77 })).toBe(false);
    expect(isValidRealMapCoordinate({ latitude: 12.97, longitude: 77.59 })).toBe(true);
  });
});
