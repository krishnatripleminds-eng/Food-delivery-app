import { describe, expect, it, vi } from "vitest";
import { PaymentRepository } from "./payment.repository";

function repository() {
  const instance = new PaymentRepository({
    getOrThrow: () => "postgres://test",
  } as never);
  const query = vi.fn();
  (instance as unknown as { pool: { query: typeof query } }).pool = { query };
  return { instance, query };
}

describe("PaymentRepository.adminFinance", () => {
  it("maps authoritative payment, order, reconciliation, and COD aggregates", async () => {
    const context = repository();
    context.query
      .mockResolvedValueOnce({
        rows: [{ capturedMinor: 1200, pendingMinor: 300, failedMinor: 400, refundedMinor: 500 }],
      })
      .mockResolvedValueOnce({
        rows: [{ grossOrderValueMinor: 2400, recordedPlatformFeeMinor: 150 }],
      })
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({
        rows: [
          {
            id: "payment-1",
            providerReference: "provider-1",
            amountMinor: 1200,
            currency: "INR",
            paymentMethod: "UPI",
            paymentStatus: "CAPTURED",
            paymentCreatedAt: "2026-10-12T10:00:00.000Z",
            paymentUpdatedAt: "2026-10-12T10:05:00.000Z",
            orderNumber: "FD-100",
            orderTotalMinor: 1200,
            orderCurrency: "INR",
            restaurantNameSnapshot: "Spice Garden",
            orderStatus: "DELIVERED",
          },
        ],
      })
      .mockResolvedValueOnce({
        rows: [
          { amountOrCurrencyMismatches: 0, capturedOnClosedOrders: 0, refundStateMismatches: 0 },
        ],
      })
      .mockResolvedValueOnce({
        rows: [{ orderCount: 2, orderValueMinor: 1800, deliveredCount: 1, cancelledCount: 0 }],
      });

    const from = new Date("2026-10-12T00:00:00.000Z");
    const to = new Date("2026-10-13T00:00:00.000Z");
    const result = await context.instance.adminFinance({
      from,
      to,
      page: 2,
      pageSize: 1,
      status: "CAPTURED",
      paymentMethod: "UPI",
      orderReference: "FD-100",
      restaurant: "Spice",
    });

    expect(result.summary).toEqual({
      grossOrderValueMinor: 2400,
      recordedPlatformFeeMinor: 150,
      capturedMinor: 1200,
      pendingMinor: 300,
      failedMinor: 400,
      refundedMinor: 500,
    });
    expect(result.records[0]).toMatchObject({
      orderReference: "FD-100",
      amountMinor: 1200,
      amountMatchesOrder: true,
      currencyMatchesOrder: true,
    });
    expect(result.reconciliation).toEqual({
      amountOrCurrencyMismatches: 0,
      capturedOnClosedOrders: 0,
      refundStateMismatches: 0,
    });
    expect(result.cod).toEqual({
      orderCount: 2,
      orderValueMinor: 1800,
      deliveredCount: 1,
      cancelledCount: 0,
      collectionStatus: "UNAVAILABLE",
    });
    expect(context.query).toHaveBeenCalledWith(
      expect.stringContaining('p."createdAt" >= $1 AND p."createdAt" < $2'),
      expect.arrayContaining([from, to, "CAPTURED", "UPI", "%FD-100%", "%Spice%"]),
    );
    expect(context.query).toHaveBeenCalledWith(expect.stringContaining('"subtotalMinor"'), [
      from,
      to,
    ]);
  });

  it("uses page size and offset from the filtered query", async () => {
    const context = repository();
    context.query
      .mockResolvedValueOnce({ rows: [{}] })
      .mockResolvedValueOnce({ rows: [{}] })
      .mockResolvedValueOnce({ rows: [{ total: 25 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{}] })
      .mockResolvedValueOnce({ rows: [{}] });

    await context.instance.adminFinance({
      from: new Date("2026-10-12T00:00:00.000Z"),
      to: new Date("2026-10-13T00:00:00.000Z"),
      page: 3,
      pageSize: 10,
    });

    const recordQuery = context.query.mock.calls.at(3);
    expect(recordQuery).toBeDefined();
    if (!recordQuery) return;
    expect(recordQuery[0]).toContain("LIMIT $3 OFFSET $4");
    expect(recordQuery[1]).toEqual([
      new Date("2026-10-12T00:00:00.000Z"),
      new Date("2026-10-13T00:00:00.000Z"),
      10,
      20,
    ]);
  });
});

describe("PaymentRepository.adminSettlementReadiness", () => {
  it("maps exact merchant readiness totals, exclusions, and unavailable payable state", async () => {
    const context = repository();
    context.query.mockResolvedValueOnce({ rows: [{ total: 2 }] }).mockResolvedValueOnce({
      rows: [
        {
          restaurantId: "11111111-1111-4111-8111-111111111111",
          restaurantNameSnapshot: "Spice Garden",
          orderCount: 4,
          eligibleCapturedMinor: 1200,
          recordedPlatformFeeMinor: 120,
          recordedRefundMinor: 300,
          codAwaitingCollectionMinor: 900,
          deliveredCodCount: 1,
          uncapturedOnlineCount: 1,
          duplicateCapturedOrderCount: 1,
          amountMismatchCount: 1,
          currencyMismatchCount: 1,
          refundEvidenceMissingCount: 1,
        },
      ],
    });

    const result = await context.instance.adminSettlementReadiness({
      from: new Date("2026-10-12T00:00:00.000Z"),
      to: new Date("2026-10-13T00:00:00.000Z"),
      page: 2,
      pageSize: 1,
      restaurantId: "11111111-1111-4111-8111-111111111111",
    });

    expect(result.pagination).toEqual({ page: 2, pageSize: 1, total: 2, pages: 2 });
    expect(result.merchants[0]).toEqual({
      restaurantId: "11111111-1111-4111-8111-111111111111",
      restaurant: "Spice Garden",
      orderCount: 4,
      eligibleCapturedMinor: 1200,
      recordedPlatformFeeMinor: 120,
      recordedRefundMinor: 300,
      codAwaitingCollectionMinor: 900,
      deliveredCodCount: 1,
      exclusions: [
        "Pending or failed online payments",
        "Multiple captured attempts for an order",
        "Captured amount differs from order total",
        "Currency is not the supported INR order currency",
        "Refund state lacks a recorded amount",
        "Settlement rule, COD collection, and payout history are not recorded",
      ],
      exclusionCounts: {
        uncapturedOnline: 1,
        duplicateCaptured: 1,
        amountMismatch: 1,
        currencyMismatch: 1,
        refundEvidenceMissing: 1,
      },
      payable: {
        status: "UNAVAILABLE",
        reason:
          "Settlement rule, merchant entitlement, COD collection, and payout history are not established.",
      },
    });
    const merchantQuery = context.query.mock.calls[1]?.[0] as string;
    expect(merchantQuery).toContain('"platformFeeMinor"');
    expect(merchantQuery).toContain('"Payment"');
    expect(merchantQuery).toContain('"capturedCurrencyMismatch" = 0');
    expect(merchantQuery).toContain("LIMIT $4 OFFSET $5");
    expect(context.query.mock.calls[1]?.[1]).toEqual([
      new Date("2026-10-12T00:00:00.000Z"),
      new Date("2026-10-13T00:00:00.000Z"),
      "11111111-1111-4111-8111-111111111111",
      1,
      1,
    ]);
  });

  it("returns an honest empty result without inventing merchants", async () => {
    const context = repository();
    context.query
      .mockResolvedValueOnce({ rows: [{ total: 0 }] })
      .mockResolvedValueOnce({ rows: [] });
    await expect(
      context.instance.adminSettlementReadiness({
        from: new Date("2026-10-12T00:00:00.000Z"),
        to: new Date("2026-10-13T00:00:00.000Z"),
        page: 1,
        pageSize: 20,
      }),
    ).resolves.toMatchObject({ pagination: { total: 0, pages: 0 }, merchants: [] });
  });
});
