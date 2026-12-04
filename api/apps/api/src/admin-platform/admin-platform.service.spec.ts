import { describe, expect, it, vi } from "vitest";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { AdminPlatformService } from "./admin-platform.service";

function context(role = "ADMIN") {
  const tokens = { verify: vi.fn().mockResolvedValue({ firebaseUid: "admin" }) };
  const users = { upsertFromPrincipal: vi.fn().mockResolvedValue({ id: "admin-id", role, status: "ACTIVE" }) };
  const repository = {
    getConfiguration: vi.fn().mockResolvedValue({ platformName: "Mealora" }),
    updateConfiguration: vi.fn().mockResolvedValue({ platformName: "Mealora" }),
    listCategories: vi.fn().mockResolvedValue([]), createContent: vi.fn().mockResolvedValue({ id: "content-1" }),
    createCategory: vi.fn(), updateCategory: vi.fn(), listZones: vi.fn(), createZone: vi.fn(), updateZone: vi.fn(), listOffers: vi.fn(), createOffer: vi.fn(), updateOffer: vi.fn(),
  };
  return { service: new AdminPlatformService(tokens as never, users as never, repository as never), repository };
}

describe("AdminPlatformService", () => {
  it("requires an active Admin for reads", async () => {
    const { service } = context("CUSTOMER");
    await expect(service.configuration("Bearer token")).rejects.toBeInstanceOf(ForbiddenException);
  });
  it("validates configuration bounds before persistence", async () => {
    const { service, repository } = context();
    await expect(service.updateConfiguration("Bearer token", { platformName: "Mealora", defaultCurrency: "INR", serviceRadiusKm: 0, discoveryEnabled: true })).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.updateConfiguration).not.toHaveBeenCalled();
  });
  it("persists validated configuration with the authenticated actor", async () => {
    const { service, repository } = context();
    await service.updateConfiguration("Bearer token", { platformName: "Mealora", defaultCurrency: "INR", serviceRadiusKm: 12, discoveryEnabled: false });
    expect(repository.updateConfiguration).toHaveBeenCalledWith({ platformName: "Mealora", defaultCurrency: "INR", serviceRadiusKm: 12, discoveryEnabled: false }, "admin-id");
  });
  it("rejects unsafe public-content destinations", async () => {
    const { service, repository } = context();
    await expect(service.createContent("Bearer token", { kind: "FOOTER_LINK", destination: "javascript:alert(1)" })).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createContent).not.toHaveBeenCalled();
  });
  it("passes coordinates through validated zone creation", async () => {
    const { service, repository } = context();
    repository.createZone.mockResolvedValue({ id: "zone-1", latitude: 12.9716, longitude: 77.5946 });
    await service.createZone("Bearer token", {
      name: "Central Bengaluru",
      city: "Bengaluru",
      radiusKm: 8,
      latitude: 12.9716,
      longitude: 77.5946,
    });
    expect(repository.createZone).toHaveBeenCalledWith(
      expect.objectContaining({ latitude: 12.9716, longitude: 77.5946 }),
      "admin-id",
    );
  });
  it.each([
    { latitude: 91, longitude: 77.5 },
    { latitude: 12.9, longitude: 181 },
    { latitude: Number.NaN, longitude: 77.5 },
  ])("rejects invalid zone coordinates", async (coordinates) => {
    const { service, repository } = context();
    await expect(
      service.createZone("Bearer token", {
        name: "Invalid zone",
        city: "Bengaluru",
        radiusKm: 8,
        ...coordinates,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.createZone).not.toHaveBeenCalled();
  });
  it("preserves omitted coordinates on partial updates", async () => {
    const { service, repository } = context();
    repository.updateZone.mockResolvedValue({ id: "zone-1" });
    await service.updateZone("Bearer token", "zone-1", { radiusKm: 10 });
    expect(repository.updateZone).toHaveBeenCalledWith(
      "zone-1",
      expect.objectContaining({ latitude: undefined, longitude: undefined, radiusKm: 10 }),
      "admin-id",
    );
  });
  it("accepts coordinate changes and explicit nullable clears on updates", async () => {
    const { service, repository } = context();
    repository.updateZone.mockResolvedValue({ id: "zone-1" });
    await service.updateZone("Bearer token", "zone-1", {
      latitude: null,
      longitude: 77.6,
    });
    expect(repository.updateZone).toHaveBeenCalledWith(
      "zone-1",
      expect.objectContaining({ latitude: null, longitude: 77.6 }),
      "admin-id",
    );
  });
});
