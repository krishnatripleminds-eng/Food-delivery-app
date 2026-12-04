import { BadRequestException, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { AdminSettlementService } from "./admin-settlement.service";
import type { PaymentRepository } from "./payment.repository";

function service(
  role: "CUSTOMER" | "ADMIN",
  anonymous = false,
  status: "ACTIVE" | "DISABLED" = "ACTIVE",
) {
  const tokens = {
    verify: anonymous
      ? vi.fn().mockRejectedValue(new UnauthorizedException("Authentication is required."))
      : vi.fn().mockResolvedValue({ firebaseUid: "uid" }),
  };
  const users = {
    upsertFromPrincipal: vi.fn().mockResolvedValue({ role, status }),
  };
  const payments = { adminSettlementReadiness: vi.fn().mockResolvedValue({ merchants: [] }) };
  return {
    service: new AdminSettlementService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
      payments as unknown as PaymentRepository,
    ),
    payments,
  };
}

describe("AdminSettlementService", () => {
  it("enforces authentication and Admin authorization", async () => {
    await expect(service("ADMIN", true).service.overview(undefined, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(service("CUSTOMER").service.overview("Bearer token", {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const inactive = service("ADMIN", false, "DISABLED");
    await expect(inactive.service.overview("Bearer token", {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(inactive.payments.adminSettlementReadiness).not.toHaveBeenCalled();
  });

  it("validates period, UUID, and pagination inputs", async () => {
    const context = service("ADMIN");
    await expect(
      context.service.overview("Bearer token", { from: "invalid" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      context.service.overview("Bearer token", { restaurantId: "not-a-uuid" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      context.service.overview("Bearer token", { pageSize: "0" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("passes the UTC period, merchant filter, and pagination to the repository", async () => {
    const context = service("ADMIN");
    await context.service.overview("Bearer token", {
      from: "2026-10-12T00:00:00.000Z",
      to: "2026-10-13T00:00:00.000Z",
      page: "2",
      pageSize: "10",
      restaurantId: "11111111-1111-4111-8111-111111111111",
    });
    expect(context.payments.adminSettlementReadiness).toHaveBeenCalledWith({
      from: new Date("2026-10-12T00:00:00.000Z"),
      to: new Date("2026-10-13T00:00:00.000Z"),
      page: 2,
      pageSize: 10,
      restaurantId: "11111111-1111-4111-8111-111111111111",
    });
  });
});
