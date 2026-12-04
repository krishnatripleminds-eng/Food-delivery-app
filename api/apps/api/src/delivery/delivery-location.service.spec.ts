import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { DeliveryLocationRepository } from "./delivery-location.repository";
import { DeliveryLocationService } from "./delivery-location.service";

function repository() {
  return {
    update: vi.fn(),
    forDeliveryPartner: vi.fn(),
    forCustomer: vi.fn(),
    forRestaurantPartner: vi.fn(),
  };
}

describe("DeliveryLocationService", () => {
  it("validates update coordinates before persistence", async () => {
    const repo = repository();
    const service = new DeliveryLocationService(repo as unknown as DeliveryLocationRepository);
    expect(() =>
      service.update("partner", "assignment", {
        requestId: "11111111-1111-4111-8111-111111111111",
        latitude: 120,
        longitude: 77,
        accuracy: 10,
        recordedAt: new Date().toISOString(),
      }),
    ).toThrow(BadRequestException);
    expect(repo.update).not.toHaveBeenCalled();
  });

  it("returns only the privacy-safe customer DTO", async () => {
    const repo = repository();
    repo.forCustomer.mockResolvedValue({
      latitude: 12.9,
      longitude: 77.6,
      accuracy: 12,
      recordedAt: "2026-10-08T10:00:00.000Z",
      freshness: "LIVE",
    });
    const service = new DeliveryLocationService(repo as unknown as DeliveryLocationRepository);
    const result = await service.forCustomer("customer", "order");
    expect(result).not.toHaveProperty("assignmentId");
    expect(result).not.toHaveProperty("deliveryPartnerId");
    expect(result).not.toHaveProperty("requestId");
  });

  it.each([
    ["customer", "forCustomer"],
    ["restaurant", "forRestaurantPartner"],
    ["delivery", "forDeliveryPartner"],
  ] as const)("uses not-found semantics for unauthorized %s reads", async (_role, method) => {
    const repo = repository();
    repo[method].mockResolvedValue(null);
    const service = new DeliveryLocationService(repo as unknown as DeliveryLocationRepository);
    const call =
      method === "forCustomer"
        ? service.forCustomer("user", "foreign")
        : method === "forRestaurantPartner"
          ? service.forRestaurantPartner("user", "foreign")
          : service.forDeliveryPartner("user", "foreign");
    await expect(call).rejects.toBeInstanceOf(NotFoundException);
  });
});
