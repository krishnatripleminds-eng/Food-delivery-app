import { describe, expect, it } from "vitest";
import {
  defaultDiscoveryState,
  discoveryStateToSearchParams,
  parseDiscoveryQuery,
  resetDiscoveryFilters,
} from "@/features/discovery/discovery-query";

describe("discovery URL state", () => {
  it("maps supported query parameters to typed state", () => {
    const state = parseDiscoveryQuery(
      new URLSearchParams(
        "query=pizza&category=fast-food&diet=veg&sort=rating&filter=open,free-delivery&rating=4.5&eta=30&cuisine=Pizza,Italian&price=2,3&location=MG+Road",
      ),
    );
    expect(state).toMatchObject({
      query: "pizza",
      category: "fast-food",
      dietary: "VEG",
      sort: "RATING",
      openNow: true,
      freeDelivery: true,
      minimumRating: 4.5,
      maximumDeliveryMinutes: 30,
      cuisines: ["Pizza", "Italian"],
      priceLevels: [2, 3],
      location: "MG Road",
    });
  });

  it("serializes active discovery state into a shareable URL", () => {
    const params = discoveryStateToSearchParams({
      ...defaultDiscoveryState,
      query: "biryani",
      dietary: "NON_VEG",
      openNow: true,
      sort: "DISTANCE",
      cuisines: ["Indian"],
    });
    expect(params.get("query")).toBe("biryani");
    expect(params.get("diet")).toBe("non-veg");
    expect(params.get("filter")).toBe("open");
    expect(params.get("sort")).toBe("distance");
    expect(params.get("cuisine")).toBe("Indian");
  });

  it("falls back safely for unsupported values", () => {
    const state = parseDiscoveryQuery(new URLSearchParams("diet=vegan&sort=popular&price=9"));
    expect(state.dietary).toBe("ALL");
    expect(state.sort).toBe("RECOMMENDED");
    expect(state.priceLevels).toEqual([]);
  });

  it("resets filters while preserving location context", () => {
    const reset = resetDiscoveryFilters({
      ...defaultDiscoveryState,
      query: "pizza",
      dietary: "VEG",
      freeDelivery: true,
      location: "Jayanagar, Bengaluru",
    });
    expect(reset).toEqual({ ...defaultDiscoveryState, location: "Jayanagar, Bengaluru" });
  });
});
