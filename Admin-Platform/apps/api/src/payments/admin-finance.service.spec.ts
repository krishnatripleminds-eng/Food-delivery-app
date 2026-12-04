import { BadRequestException, ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { AdminFinanceService } from "./admin-finance.service";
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
    upsertFromPrincipal: vi.fn().mockResolvedValue({ id: "actor", role, status }),
  };
  const payments = {
    adminFinance: vi.fn().mockResolvedValue({
      summary: {
        grossOrderValueMinor: 0,
        recordedPlatformFeeMinor: 0,
        capturedMinor: 0,
        pendingMinor: 0,
        failedMinor: 0,
        refundedMinor: 0,
      },
      pagination: { page: 1, pageSize: 20, total: 0, pages: 0 },
      records: [],
      reconciliation: {
        amountOrCurrencyMismatches: 0,
        capturedOnClosedOrders: 0,
        refundStateMismatches: 0,
      },
      cod: {
        orderCount: 0,
        orderValueMinor: 0,
        deliveredCount: 0,
        cancelledCount: 0,
        collectionStatus: "UNAVAILABLE",
      },
    }),
  };
  return {
    service: new AdminFinanceService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
      payments as unknown as PaymentRepository,
    ),
    payments,
  };
}

describe("AdminFinanceService", () => {
  it("rejects anonymous requests", async () => {
    await expect(service("ADMIN", true).service.overview(undefined, {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });

  it("rejects non-Admin users", async () => {
    await expect(service("CUSTOMER").service.overview("Bearer token", {})).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it("rejects inactive accounts before financial data access", async () => {
    const context = service("ADMIN", false, "DISABLED");
    await expect(context.service.overview("Bearer token", {})).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(context.payments.adminFinance).not.toHaveBeenCalled();
  });

  it("validates dates, pagination, and payment status", async () => {
    const context = service("ADMIN");
    await expect(
      context.service.overview("Bearer token", { from: "not-a-date" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(context.service.overview("Bearer token", { page: "0" })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      context.service.overview("Bearer token", { status: "settled" }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      context.service.overview("Bearer token", { paymentMethod: "bitcoin" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("passes normalized filters to the authoritative payment repository", async () => {
    const context = service("ADMIN");
    await context.service.overview("Bearer token", {
      from: "2026-10-12T00:00:00.000Z",
      to: "2026-10-13T00:00:00.000Z",
      page: "2",
      pageSize: "10",
      status: "captured",
      paymentMethod: " card ",
      orderReference: " FD-100 ",
      restaurant: " Spice Garden ",
    });
    expect(context.payments.adminFinance).toHaveBeenCalledWith({
      from: new Date("2026-10-12T00:00:00.000Z"),
      to: new Date("2026-10-13T00:00:00.000Z"),
      page: 2,
      pageSize: 10,
      status: "CAPTURED",
      paymentMethod: "CARD",
      orderReference: "FD-100",
      restaurant: "Spice Garden",
    });
  });

  it("preserves an empty authoritative dataset", async () => {
    const context = service("ADMIN");
    await expect(context.service.overview("Bearer token", {})).resolves.toMatchObject({
      pagination: { total: 0 },
      records: [],
    });
  });
});
