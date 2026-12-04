import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { PartnerAuthService } from "./partner-auth.service";

function identity(role: "CUSTOMER" | "MERCHANT", status: "ACTIVE" | "SUSPENDED" = "ACTIVE") {
  return {
    id: "user-1",
    firebaseUid: "firebase-1",
    role,
    status,
    email: null,
    phone: null,
    displayName: null,
    foodPreference: null,
    foodInterests: [],
    preferencesCompleted: false,
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  } as const;
}

function serviceFor(user: ReturnType<typeof identity>) {
  const tokens = { verify: vi.fn().mockResolvedValue({ firebaseUid: "firebase-1" }) };
  const users = { upsertFromPrincipal: vi.fn().mockResolvedValue(user) };
  return new PartnerAuthService(
    tokens as unknown as FirebaseTokenService,
    users as unknown as UserRepository,
  );
}

describe("PartnerAuthService", () => {
  it("permits an active MERCHANT identity", async () => {
    await expect(
      serviceFor(identity("MERCHANT")).requirePartner("Bearer token"),
    ).resolves.toMatchObject({
      role: "MERCHANT",
    });
  });

  it("blocks a customer from the partner API", async () => {
    await expect(
      serviceFor(identity("CUSTOMER")).requirePartner("Bearer token"),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("blocks a suspended merchant", async () => {
    await expect(
      serviceFor(identity("MERCHANT", "SUSPENDED")).requirePartner("Bearer token"),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
