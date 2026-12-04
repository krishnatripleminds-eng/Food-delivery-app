import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { AdminFinanceService } from "./admin-finance.service";
import { AdminSettlementService } from "./admin-settlement.service";
import { PaymentRepository } from "./payment.repository";

const testDatabaseUrl = process.env.FINANCE_TEST_DATABASE_URL;
const describeIntegration = describe.skipIf(!testDatabaseUrl);
const periodFrom = new Date("2026-10-12T00:00:00.000Z");
const periodTo = new Date("2026-10-13T00:00:00.000Z");

type Fixture = {
  adminId: string;
  customerId: string;
  restaurantId: string;
  secondRestaurantId: string;
  orderIds: string[];
  paymentIds: string[];
  runPrefix: string;
};

function assertSafeDatabaseUrl(value: string) {
  const parsed = new URL(value);
  const [databaseNamePart] = parsed.pathname.replace(/^\//, "").split("?");
  const databaseName = (databaseNamePart ?? "").toLowerCase();
  const hostIsLocal = ["localhost", "127.0.0.1", "::1"].includes(parsed.hostname);
  const explicitlyNamedTestDatabase = /(^|[-_])(test|testing|finance)([-_]|$)/.test(databaseName);
  if (!hostIsLocal || !explicitlyNamedTestDatabase) {
    throw new Error(
      "FINANCE_TEST_DATABASE_URL must point to a local database whose name explicitly contains test, testing, or finance.",
    );
  }
}

function configFor(value: string) {
  return { getOrThrow: () => value } as never;
}

async function insertFixture(pool: Pool): Promise<Fixture> {
  const runPrefix = `finance_it_${randomUUID().replaceAll("-", "").slice(0, 16)}`;
  const adminId = randomUUID();
  const customerId = randomUUID();
  const merchantId = randomUUID();
  const secondMerchantId = randomUUID();
  const restaurantId = randomUUID();
  const secondRestaurantId = randomUUID();
  const orderIds: string[] = [];
  const paymentIds: string[] = [];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      `INSERT INTO "User" ("id", "firebaseUid", "role", "status", "email", "updatedAt")
       VALUES ($1, $2, 'ADMIN', 'ACTIVE', $3, NOW()), ($4, $5, 'CUSTOMER', 'ACTIVE', $6, NOW())`,
      [
        adminId,
        `${runPrefix}_admin`,
        `${runPrefix}@example.test`,
        customerId,
        `${runPrefix}_customer`,
        `${runPrefix}.customer@example.test`,
      ],
    );
    await client.query(
      `INSERT INTO "Merchant" ("id", "userId", "displayName", "updatedAt")
       VALUES ($1, $2, 'Finance Test Merchant A', NOW()), ($3, $4, 'Finance Test Merchant B', NOW())`,
      [merchantId, adminId, secondMerchantId, customerId],
    );
    await client.query(
      `INSERT INTO "Restaurant" ("id", "merchantId", "businessType", "displayName", "slug", "updatedAt")
       VALUES ($1, $2, 'RESTAURANT', 'Finance Test Kitchen A', $3, NOW()),
              ($4, $5, 'RESTAURANT', 'Finance Test Kitchen B', $6, NOW())`,
      [
        restaurantId,
        merchantId,
        `${runPrefix}-kitchen-a`,
        secondRestaurantId,
        secondMerchantId,
        `${runPrefix}-kitchen-b`,
      ],
    );

    const order = async (input: {
      label: string;
      subtotal: number;
      total: number;
      fee: number;
      status?: string;
      paymentMethod: string;
      paymentState: string;
      currency?: string;
      restaurant?: string;
    }) => {
      const id = randomUUID();
      orderIds.push(id);
      await client.query(
        `INSERT INTO "Order" (
          "id", "orderNumber", "idempotencyKey", "customerId", "restaurantId",
          "restaurantNameSnapshot", "restaurantSlugSnapshot", "restaurantBusinessType",
          "status", "currency", "subtotalMinor", "discountMinor", "deliveryFeeMinor",
          "platformFeeMinor", "taxMinor", "totalMinor", "paymentMethod", "paymentState",
          "createdAt", "updatedAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,'RESTAURANT',$8,$9,$10,0,0,$11,0,$12,$13,$14,$15,$15)`,
        [
          id,
          `${runPrefix}_${input.label}`,
          `${runPrefix}_${input.label}_idem`,
          customerId,
          input.restaurant ?? restaurantId,
          input.restaurant === secondRestaurantId
            ? "Finance Test Kitchen B"
            : "Finance Test Kitchen A",
          input.restaurant === secondRestaurantId
            ? `${runPrefix}-kitchen-b`
            : `${runPrefix}-kitchen-a`,
          input.status ?? "DELIVERED",
          input.currency ?? "INR",
          input.subtotal,
          input.fee,
          input.total,
          input.paymentMethod,
          input.paymentState,
          periodFrom,
        ],
      );
      return { id, orderNumber: `${runPrefix}_${input.label}`, total: input.total };
    };

    const payment = async (input: {
      orderId: string;
      amount: number;
      status: string;
      currency?: string;
      method?: string;
      suffix: string;
    }) => {
      const id = randomUUID();
      paymentIds.push(id);
      await client.query(
        `INSERT INTO "Payment" (
          "id", "orderId", "customerId", "provider", "paymentMethod", "amountMinor",
          "currency", "status", "providerReference", "idempotencyKey", "createdAt", "updatedAt"
        ) VALUES ($1,$2,$3,'finance-test',$4,$5,$6,$7,$8,$9,$10,$10)`,
        [
          id,
          input.orderId,
          customerId,
          input.method ?? "CARD",
          input.amount,
          input.currency ?? "INR",
          input.status,
          `${runPrefix}_provider_${input.suffix}`,
          `${runPrefix}_payment_${input.suffix}`,
          periodFrom,
        ],
      );
    };

    const captured = await order({
      label: "captured",
      subtotal: 1000,
      total: 1100,
      fee: 100,
      paymentMethod: "CARD",
      paymentState: "CAPTURED",
    });
    await payment({ orderId: captured.id, amount: 1100, status: "CAPTURED", suffix: "captured" });
    const pending = await order({
      label: "pending",
      subtotal: 500,
      total: 600,
      fee: 50,
      paymentMethod: "CARD",
      paymentState: "PENDING",
    });
    await payment({ orderId: pending.id, amount: 600, status: "PENDING", suffix: "pending" });
    const failed = await order({
      label: "failed",
      subtotal: 700,
      total: 800,
      fee: 70,
      paymentMethod: "CARD",
      paymentState: "FAILED",
    });
    await payment({ orderId: failed.id, amount: 800, status: "FAILED", suffix: "failed" });
    const refunded = await order({
      label: "refunded",
      subtotal: 900,
      total: 1000,
      fee: 90,
      paymentMethod: "CARD",
      paymentState: "REFUNDED",
    });
    await payment({ orderId: refunded.id, amount: 1000, status: "REFUNDED", suffix: "refunded" });
    await order({
      label: "cod_delivered",
      subtotal: 1200,
      total: 1300,
      fee: 100,
      paymentMethod: "COD",
      paymentState: "NOT_REQUIRED",
    });
    const amountMismatch = await order({
      label: "amount_mismatch",
      subtotal: 800,
      total: 900,
      fee: 80,
      paymentMethod: "CARD",
      paymentState: "CAPTURED",
    });
    await payment({
      orderId: amountMismatch.id,
      amount: 850,
      status: "CAPTURED",
      suffix: "amount_mismatch",
    });
    const currencyMismatch = await order({
      label: "currency_mismatch",
      subtotal: 600,
      total: 700,
      fee: 60,
      paymentMethod: "CARD",
      paymentState: "CAPTURED",
    });
    await payment({
      orderId: currencyMismatch.id,
      amount: 700,
      status: "CAPTURED",
      currency: "USD",
      suffix: "currency_mismatch",
    });
    const duplicate = await order({
      label: "duplicate_captured",
      subtotal: 400,
      total: 500,
      fee: 40,
      paymentMethod: "CARD",
      paymentState: "CAPTURED",
    });
    await payment({
      orderId: duplicate.id,
      amount: 500,
      status: "CAPTURED",
      suffix: "duplicate_a",
    });
    await payment({
      orderId: duplicate.id,
      amount: 500,
      status: "CAPTURED",
      suffix: "duplicate_b",
    });
    await order({
      label: "cancelled",
      subtotal: 300,
      total: 350,
      fee: 30,
      status: "CANCELLED",
      paymentMethod: "COD",
      paymentState: "NOT_REQUIRED",
    });
    await order({
      label: "second_merchant",
      subtotal: 200,
      total: 250,
      fee: 20,
      paymentMethod: "COD",
      paymentState: "NOT_REQUIRED",
      restaurant: secondRestaurantId,
    });
    await client.query("COMMIT");
    return {
      adminId,
      customerId,
      restaurantId,
      secondRestaurantId,
      orderIds,
      paymentIds,
      runPrefix,
    };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

describeIntegration("persisted Finance and Settlement APIs", () => {
  let pool: Pool;
  let repository: PaymentRepository;
  let finance: AdminFinanceService;
  let settlement: AdminSettlementService;
  let fixture: Fixture;

  beforeAll(async () => {
    assertSafeDatabaseUrl(testDatabaseUrl as string);
    pool = new Pool({ connectionString: testDatabaseUrl });
    await pool.query("SELECT 1");
    fixture = await insertFixture(pool);
    repository = new PaymentRepository(configFor(testDatabaseUrl as string));
    const tokens = { verify: async () => ({ firebaseUid: `${fixture.runPrefix}_admin` }) };
    const users = {
      upsertFromPrincipal: async () => ({ id: fixture.adminId, role: "ADMIN", status: "ACTIVE" }),
    };
    finance = new AdminFinanceService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
      repository,
    );
    settlement = new AdminSettlementService(
      tokens as unknown as FirebaseTokenService,
      users as unknown as UserRepository,
      repository,
    );
  });

  afterAll(async () => {
    if (!pool) return;
    if (fixture) {
      await pool.query(`DELETE FROM "Payment" WHERE "id" = ANY($1::uuid[])`, [fixture.paymentIds]);
      await pool.query(`DELETE FROM "Order" WHERE "id" = ANY($1::uuid[])`, [fixture.orderIds]);
      await pool.query(`DELETE FROM "Restaurant" WHERE "id" IN ($1, $2)`, [
        fixture.restaurantId,
        fixture.secondRestaurantId,
      ]);
      await pool.query(`DELETE FROM "Merchant" WHERE "userId" IN ($1, $2)`, [
        fixture.adminId,
        fixture.customerId,
      ]);
      await pool.query(`DELETE FROM "User" WHERE "id" IN ($1, $2)`, [
        fixture.adminId,
        fixture.customerId,
      ]);
    }
    if (repository) await (repository as unknown as { pool: Pool }).pool.end();
    await pool.end();
  });

  it("calculates persisted Finance totals and exposes exact payment records", async () => {
    const result = await finance.overview("Bearer integration-test", {
      from: periodFrom.toISOString(),
      to: periodTo.toISOString(),
      page: "1",
      pageSize: "50",
    });
    expect(result.summary).toEqual({
      grossOrderValueMinor: 6300,
      recordedPlatformFeeMinor: 400,
      capturedMinor: 3650,
      pendingMinor: 600,
      failedMinor: 800,
      refundedMinor: 1000,
    });
    expect(result.pagination.total).toBe(8);
    expect(result.reconciliation).toEqual({
      amountOrCurrencyMismatches: 2,
      capturedOnClosedOrders: 0,
      refundStateMismatches: 0,
    });
    expect(result.cod).toEqual({
      orderCount: 3,
      orderValueMinor: 1900,
      deliveredCount: 2,
      cancelledCount: 1,
      collectionStatus: "UNAVAILABLE",
    });
    expect(
      result.records.some(
        (record) =>
          record.orderReference.endsWith("_amount_mismatch") && !record.amountMatchesOrder,
      ),
    ).toBe(true);
    expect(
      result.records.some(
        (record) =>
          record.orderReference.endsWith("_currency_mismatch") && !record.currencyMatchesOrder,
      ),
    ).toBe(true);
  });

  it("applies persisted status, order, and restaurant filters", async () => {
    const result = await finance.overview("Bearer integration-test", {
      from: periodFrom.toISOString(),
      to: periodTo.toISOString(),
      status: "captured",
      paymentMethod: "card",
      orderReference: `${fixture.runPrefix}_captured`,
      restaurant: "Kitchen A",
      pageSize: "1",
    });
    expect(result.pagination.total).toBe(1);
    expect(result.records[0]?.orderReference).toContain("_captured");
    expect(result.records[0]?.paymentStatus).toBe("CAPTURED");
  });

  it("aggregates persisted settlement readiness without inferring COD collection", async () => {
    const result = await settlement.overview("Bearer integration-test", {
      from: periodFrom.toISOString(),
      to: periodTo.toISOString(),
      restaurantId: fixture.restaurantId,
      pageSize: "20",
    });
    expect(result.pagination).toEqual({ page: 1, pageSize: 20, total: 1, pages: 1 });
    expect(result.merchants[0]).toMatchObject({
      restaurantId: fixture.restaurantId,
      orderCount: 9,
      eligibleCapturedMinor: 1100,
      recordedPlatformFeeMinor: 100,
      recordedRefundMinor: 1000,
      codAwaitingCollectionMinor: 1300,
      deliveredCodCount: 1,
      exclusionCounts: {
        uncapturedOnline: 3,
        duplicateCaptured: 1,
        amountMismatch: 1,
        currencyMismatch: 1,
        refundEvidenceMissing: 0,
      },
      payable: { status: "UNAVAILABLE" },
    });
    expect(result.merchants[0]?.exclusions).toContain(
      "Settlement rule, COD collection, and payout history are not recorded",
    );
  });

  it("does not return another merchant and returns an honest empty period", async () => {
    const otherMerchant = await settlement.overview("Bearer integration-test", {
      from: periodFrom.toISOString(),
      to: periodTo.toISOString(),
      restaurantId: fixture.secondRestaurantId,
    });
    expect(otherMerchant.merchants).toHaveLength(1);
    expect(otherMerchant.merchants[0]?.restaurantId).toBe(fixture.secondRestaurantId);
    expect(otherMerchant.merchants[0]?.restaurant).toBe("Finance Test Kitchen B");

    const empty = await finance.overview("Bearer integration-test", {
      from: "2030-01-01T00:00:00.000Z",
      to: "2030-01-02T00:00:00.000Z",
    });
    expect(empty.pagination).toMatchObject({ total: 0, pages: 0 });
    expect(empty.records).toEqual([]);
  });
});
