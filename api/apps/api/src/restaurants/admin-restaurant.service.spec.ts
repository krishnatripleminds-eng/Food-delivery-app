import { BadRequestException, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { AdminRestaurantService } from "./admin-restaurant.service";
import type { RestaurantRepository } from "./restaurant.repository";

function service(role: "CUSTOMER" | "ADMIN", anonymous = false) {
  const tokens = {
    verify: anonymous
      ? vi.fn().mockRejectedValue(new UnauthorizedException("Authentication is required."))
      : vi.fn().mockResolvedValue({ firebaseUid: "uid" }),
  };
  const users = {
    upsertFromPrincipal: vi.fn().mockResolvedValue({ id: "actor", role, status: "ACTIVE" }),
  };
  const restaurants = {
    findRestaurant: vi.fn().mockResolvedValue({
      id: "restaurant-1",
      approvalStatus: "UNDER_REVIEW",
    }),
    updateApprovalAsAdmin: vi.fn().mockResolvedValue({
      id: "restaurant-1",
      merchantId: "merchant-1",
      businessType: "RESTAURANT",
      displayName: "Spice Garden",
      description: null,
      slug: "spice-garden",
      logoUrl: null,
      coverImageUrl: null,
      cuisines: [],
      publicPhone: null,
      businessHours: null,
      minimumOrderMinor: 0,
      deliveryEtaMin: null,
      deliveryEtaMax: null,
      deliveryFeeMinor: 0,
      approvalStatus: "APPROVED",
      publicationStatus: "UNPUBLISHED",
      operationalStatus: "CLOSED",
      createdAt: "2026-10-06T00:00:00.000Z",
      updatedAt: "2026-10-06T00:00:00.000Z",
    }),
    adminOverview: vi.fn().mockResolvedValue({ orders: { total: 2 } }),
  };
  return {
    service: new AdminRestaurantService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
      restaurants as unknown as RestaurantRepository,
    ),
    restaurants,
  };
}

describe("AdminRestaurantService", () => {
  it("blocks non-Admin approval attempts", async () => {
    await expect(
      service("CUSTOMER").service.updateApproval("Bearer token", "restaurant-1", {
        approvalStatus: "APPROVED",
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects anonymous overview requests", async () => {
    await expect(
      service("ADMIN", true).service.overview(undefined, undefined, undefined),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("rejects invalid overview date filters", async () => {
    await expect(
      service("ADMIN").service.overview("Bearer token", "not-a-date", undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("loads authoritative overview data for an Admin period", async () => {
    const context = service("ADMIN");
    await expect(
      context.service.overview(
        "Bearer token",
        "2026-10-12T00:00:00.000Z",
        "2026-10-13T00:00:00.000Z",
      ),
    ).resolves.toMatchObject({ orders: { total: 2 } });
    expect(context.restaurants.adminOverview).toHaveBeenCalledWith(
      new Date("2026-10-12T00:00:00.000Z"),
      new Date("2026-10-13T00:00:00.000Z"),
    );
  });

  it("allows Admin approval only after review", async () => {
    const context = service("ADMIN");
    await expect(
      context.service.updateApproval("Bearer token", "restaurant-1", {
        approvalStatus: "APPROVED",
      }),
    ).resolves.toMatchObject({ approvalStatus: "APPROVED" });
    expect(context.restaurants.updateApprovalAsAdmin).toHaveBeenCalledWith(
      "actor",
      "restaurant-1",
      "APPROVED",
    );
  });

  it("allows an Admin to restore a suspended restaurant to approved", async () => {
    const context = service("ADMIN");
    context.restaurants.findRestaurant.mockResolvedValueOnce({
      id: "restaurant-1",
      approvalStatus: "SUSPENDED",
    });

    await expect(
      context.service.updateApproval("Bearer token", "restaurant-1", {
        approvalStatus: "APPROVED",
      }),
    ).resolves.toMatchObject({ approvalStatus: "APPROVED" });
    expect(context.restaurants.updateApprovalAsAdmin).toHaveBeenCalledWith(
      "actor",
      "restaurant-1",
      "APPROVED",
    );
  });

  it("moves a submitted merchant application into review", async () => {
    const context = service("ADMIN");
    context.restaurants.findRestaurant.mockResolvedValueOnce({
      id: "restaurant-1",
      approvalStatus: "SUBMITTED",
    });

    await expect(
      context.service.updateApproval("Bearer token", "restaurant-1", {
        approvalStatus: "UNDER_REVIEW",
      }),
    ).resolves.toBeDefined();
    expect(context.restaurants.updateApprovalAsAdmin).toHaveBeenCalledWith(
      "actor",
      "restaurant-1",
      "UNDER_REVIEW",
    );
  });

  it("does not move an unsubmitted draft into review", async () => {
    const context = service("ADMIN");
    context.restaurants.findRestaurant.mockResolvedValueOnce({
      id: "restaurant-1",
      approvalStatus: "DRAFT",
    });

    await expect(
      context.service.updateApproval("Bearer token", "restaurant-1", {
        approvalStatus: "UNDER_REVIEW",
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(context.restaurants.updateApprovalAsAdmin).not.toHaveBeenCalled();
  });
});
