import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { DeliveryAuthService } from "./delivery-auth.service";

function serviceFor(user: { id: string; role: string; status: string }) {
  const tokens = { verify: vi.fn().mockResolvedValue({ firebaseUid: "test-uid" }) };
  const users = { upsertFromPrincipal: vi.fn().mockResolvedValue(user) };
  return new DeliveryAuthService(
    tokens as unknown as FirebaseTokenService,
    users as unknown as UserRepository,
  );
}

describe("DeliveryAuthService", () => {
  it("rejects anonymous requests before resolving a user", async () => {
    const tokens = { verify: vi.fn().mockRejectedValue(new UnauthorizedException()) };
    const users = { upsertFromPrincipal: vi.fn() };
    const service = new DeliveryAuthService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
    );

    await expect(service.requireDeliveryPartner(undefined)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(users.upsertFromPrincipal).not.toHaveBeenCalled();
  });

  it.each(["CUSTOMER", "MERCHANT", "ADMIN"])("rejects %s accounts", async (role) => {
    await expect(
      serviceFor({ id: "user-1", role, status: "ACTIVE" }).requireDeliveryPartner("Bearer token"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects inactive delivery partners", async () => {
    await expect(
      serviceFor({
        id: "user-1",
        role: "DELIVERY_PARTNER",
        status: "SUSPENDED",
      }).requireDeliveryPartner("Bearer token"),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it("returns an active delivery partner identity", async () => {
    const user = { id: "user-1", role: "DELIVERY_PARTNER", status: "ACTIVE" } as const;
    await expect(serviceFor(user).requireDeliveryPartner("Bearer token")).resolves.toEqual(user);
  });

  it("keeps merchant and admin monitoring roles separate", async () => {
    const merchant = { id: "merchant-1", role: "MERCHANT", status: "ACTIVE" } as const;
    const admin = { id: "admin-1", role: "ADMIN", status: "ACTIVE" } as const;
    await expect(serviceFor(merchant).requireMerchant("Bearer token")).resolves.toEqual(merchant);
    await expect(serviceFor(admin).requireAdmin("Bearer token")).resolves.toEqual(admin);
    await expect(serviceFor(merchant).requireAdmin("Bearer token")).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
