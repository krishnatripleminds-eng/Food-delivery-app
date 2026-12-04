import { describe, expect, it } from "vitest";
import { HealthController } from "./health.controller";
import type { ReadinessService } from "./readiness.service";

describe("HealthController", () => {
  it("reports the API process as available", () => {
    const result = new HealthController({} as ReadinessService).check();

    expect(result.status).toBe("ok");
    expect(result.service).toBe("food-delivery-api");
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});
