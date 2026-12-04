import { createHash, randomUUID } from "node:crypto";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool, type PoolClient } from "pg";
import type { Environment } from "../config/environment";
import { assertPaymentTransition, normalizedPaymentLabel } from "./payment.domain";
import type { InitiatePaymentInput, PaymentStatus, ProviderWebhookInput } from "./payment.types";

type Row = Record<string, unknown>;

@Injectable()
export class PaymentRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async adminFinanceTrends(from: Date, to: Date) {
    const result = await this.pool.query(`SELECT date_trunc('day', o."createdAt") AS bucket, COALESCE(SUM(o."totalMinor") FILTER (WHERE o."status" NOT IN ('CANCELLED','REJECTED')),0)::int AS "gmvMinor", COALESCE(SUM(o."platformFeeMinor") FILTER (WHERE o."status" NOT IN ('CANCELLED','REJECTED') AND o."paymentState" IN ('CAPTURED','NOT_REQUIRED')),0)::int AS "recordedPlatformFeeMinor", COUNT(*) FILTER (WHERE o."paymentMethod"='COD')::int AS "codOrderCount", COALESCE(SUM(o."totalMinor") FILTER (WHERE o."paymentMethod"='COD'),0)::int AS "codOrderValueMinor" FROM "Order" o WHERE o."createdAt">=$1 AND o."createdAt"<$2 GROUP BY 1 ORDER BY 1`, [from, to]);
    const payments = await this.pool.query(`SELECT date_trunc('day', "createdAt") AS bucket, "status", COALESCE(SUM("amountMinor"),0)::int AS total FROM "Payment" WHERE "createdAt">=$1 AND "createdAt"<$2 GROUP BY 1,"status" ORDER BY 1`, [from, to]);
    return { buckets: result.rows.map((row) => ({ bucket: new Date(String(row.bucket)).toISOString(), gmvMinor: Number(row.gmvMinor), recordedPlatformFeeMinor: Number(row.recordedPlatformFeeMinor), codOrderCount: Number(row.codOrderCount), codOrderValueMinor: Number(row.codOrderValueMinor), paymentStatusTotals: payments.rows.filter((payment) => String(payment.bucket) === String(row.bucket)).map((payment) => ({ status: String(payment.status), amountMinor: Number(payment.total) })) })) };
  }

  async createAttempt(
    customerId: string,
    orderId: string,
    provider: string,
    input: InitiatePaymentInput,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(
        `SELECT * FROM "Order" WHERE ("id"::text = $2 OR "orderNumber" = $2) AND "customerId" = $1 FOR UPDATE`,
        [customerId, orderId],
      );
      const order = orderResult.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      const repeated = await client.query(
        `SELECT * FROM "Payment" WHERE "customerId" = $1 AND "idempotencyKey" = $2`,
        [customerId, input.idempotencyKey],
      );
      const prior = repeated.rows[0] as Row | undefined;
      if (prior) {
        if (
          prior.orderId !== order.id ||
          prior.provider !== provider ||
          prior.paymentMethod !== input.paymentMethod ||
          Number(prior.amountMinor) !== input.amountMinor ||
          prior.currency !== input.currency
        ) {
          throw new ConflictException(
            "This payment idempotency key was already used for a different request.",
          );
        }
        await client.query("COMMIT");
        return this.safe(prior);
      }
      if (order.status !== "PLACED") {
        throw new ConflictException("Payment can only be initiated while the order is placed.");
      }
      if (order.paymentMethod === "COD") {
        throw new ConflictException("Cash on Delivery does not require online payment.");
      }
      if (order.paymentMethod !== input.paymentMethod) {
        throw new BadRequestException("Payment method does not match the order.");
      }
      if (Number(order.totalMinor) !== input.amountMinor) {
        throw new BadRequestException(
          "Payment amount does not match the authoritative order total.",
        );
      }
      if (String(order.currency).toUpperCase() !== input.currency) {
        throw new BadRequestException("Payment currency does not match the order.");
      }
      const paymentId = randomUUID();
      const inserted = await client.query(
        `INSERT INTO "Payment" (
          "id", "orderId", "customerId", "provider", "paymentMethod", "amountMinor",
          "currency", "status", "idempotencyKey", "updatedAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,'CREATED',$8,NOW()) RETURNING *`,
        [
          paymentId,
          order.id,
          customerId,
          provider,
          input.paymentMethod,
          input.amountMinor,
          input.currency,
          input.idempotencyKey,
        ],
      );
      await client.query(
        `UPDATE "Order" SET "paymentState" = 'CREATED', "updatedAt" = NOW() WHERE "id" = $1`,
        [order.id],
      );
      await this.audit(client, paymentId, customerId, "PAYMENT_CREATED", null, "CREATED", null);
      await client.query("COMMIT");
      return this.safe(inserted.rows[0] as Row);
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") {
        const repeated = await this.findByIdempotency(customerId, input.idempotencyKey);
        if (repeated) return repeated;
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async markPending(customerId: string, paymentId: string, providerReference: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT * FROM "Payment" WHERE "id" = $1 AND "customerId" = $2 FOR UPDATE`,
        [paymentId, customerId],
      );
      const payment = result.rows[0] as Row | undefined;
      if (!payment) throw new NotFoundException("Payment not found.");
      if (payment.status === "PENDING") {
        if (payment.providerReference !== providerReference) {
          throw new ConflictException(
            "Payment initiation returned a conflicting provider reference.",
          );
        }
        await client.query("COMMIT");
        return this.customerPayment(customerId, paymentId);
      }
      assertPaymentTransition(payment.status as PaymentStatus, "PENDING");
      await client.query(
        `UPDATE "Payment" SET "status" = 'PENDING', "providerReference" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
        [providerReference, paymentId],
      );
      await client.query(
        `UPDATE "Order" SET "paymentState" = 'PENDING', "updatedAt" = NOW() WHERE "id" = $1`,
        [payment.orderId],
      );
      await this.audit(
        client,
        paymentId,
        customerId,
        "PAYMENT_PENDING",
        payment.status as PaymentStatus,
        "PENDING",
        null,
      );
      await client.query("COMMIT");
      return this.customerPayment(customerId, paymentId);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async customerPayment(customerId: string, paymentOrOrderId: string) {
    const result = await this.pool.query(
      `SELECT p.* FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId"
       WHERE p."customerId" = $1 AND (p."id"::text = $2 OR o."id"::text = $2 OR o."orderNumber" = $2)
       ORDER BY p."createdAt" DESC LIMIT 1`,
      [customerId, paymentOrOrderId],
    );
    return result.rows[0] ? this.safe(result.rows[0] as Row) : null;
  }

  async adminFinance(filters: {
    from: Date;
    to: Date;
    page: number;
    pageSize: number;
    status?: string;
    paymentMethod?: string;
    orderReference?: string;
    restaurant?: string;
  }) {
    const conditions = [`p."createdAt" >= $1`, `p."createdAt" < $2`];
    const values: unknown[] = [filters.from, filters.to];
    const add = (condition: string, value: unknown) => {
      values.push(value);
      conditions.push(condition.replaceAll("$VALUE", `$${values.length}`));
    };
    if (filters.status) add(`p."status" = $VALUE`, filters.status);
    if (filters.paymentMethod) add(`p."paymentMethod" = $VALUE`, filters.paymentMethod);
    if (filters.orderReference) {
      add(
        `(o."orderNumber" ILIKE $VALUE OR o."id"::text ILIKE $VALUE)`,
        `%${filters.orderReference}%`,
      );
    }
    if (filters.restaurant)
      add(`o."restaurantNameSnapshot" ILIKE $VALUE`, `%${filters.restaurant}%`);
    const where = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.pageSize;
    const [summary, orderSummary, count, records, reconciliation, cod] = await Promise.all([
      this.pool.query(
        `SELECT
           COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" = 'CAPTURED'), 0)::int AS "capturedMinor",
           COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" IN ('CREATED', 'PENDING', 'AUTHORIZED')), 0)::int AS "pendingMinor",
           COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" = 'FAILED'), 0)::int AS "failedMinor",
           COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" = 'REFUNDED'), 0)::int AS "refundedMinor"
         FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId" WHERE ${where}`,
        values,
      ),
      this.pool.query(
        `SELECT
           COALESCE(SUM("subtotalMinor") FILTER (WHERE "status" NOT IN ('CANCELLED', 'REJECTED')), 0)::int AS "grossOrderValueMinor",
           COALESCE(SUM("platformFeeMinor") FILTER (WHERE "status" NOT IN ('CANCELLED', 'REJECTED') AND "paymentState" IN ('CAPTURED', 'NOT_REQUIRED')), 0)::int AS "recordedPlatformFeeMinor"
         FROM "Order" WHERE "createdAt" >= $1 AND "createdAt" < $2`,
        [filters.from, filters.to],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS "total" FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId" WHERE ${where}`,
        values,
      ),
      this.pool.query(
        `SELECT p."id", p."providerReference", p."amountMinor", p."currency", p."paymentMethod", p."status" AS "paymentStatus", p."createdAt" AS "paymentCreatedAt", p."updatedAt" AS "paymentUpdatedAt",
                o."orderNumber", o."totalMinor" AS "orderTotalMinor", o."currency" AS "orderCurrency", o."restaurantNameSnapshot", o."status" AS "orderStatus"
         FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId" WHERE ${where}
         ORDER BY p."createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, filters.pageSize, offset],
      ),
      this.pool.query(
        `SELECT
           COUNT(*) FILTER (WHERE p."amountMinor" <> o."totalMinor" OR p."currency" <> o."currency")::int AS "amountOrCurrencyMismatches",
           COUNT(*) FILTER (WHERE p."status" = 'CAPTURED' AND o."status" IN ('CANCELLED', 'REJECTED'))::int AS "capturedOnClosedOrders",
           COUNT(*) FILTER (WHERE p."status" = 'REFUNDED' AND o."paymentState" <> 'REFUNDED')::int AS "refundStateMismatches"
         FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId" WHERE ${where}`,
        values,
      ),
      this.pool.query(
        `SELECT
           COUNT(*)::int AS "orderCount",
           COALESCE(SUM("totalMinor"), 0)::int AS "orderValueMinor",
           COUNT(*) FILTER (WHERE "status" = 'DELIVERED')::int AS "deliveredCount",
           COUNT(*) FILTER (WHERE "status" IN ('CANCELLED', 'REJECTED'))::int AS "cancelledCount"
         FROM "Order" WHERE "createdAt" >= $1 AND "createdAt" < $2 AND "paymentMethod" = 'COD'`,
        [filters.from, filters.to],
      ),
    ]);
    const summaryRow = summary.rows[0] as Row;
    const orderSummaryRow = orderSummary.rows[0] as Row;
    const countRow = count.rows[0] as Row;
    const reconciliationRow = reconciliation.rows[0] as Row;
    const codRow = cod.rows[0] as Row;
    return {
      summary: {
        grossOrderValueMinor: Number(orderSummaryRow.grossOrderValueMinor ?? 0),
        recordedPlatformFeeMinor: Number(orderSummaryRow.recordedPlatformFeeMinor ?? 0),
        capturedMinor: Number(summaryRow.capturedMinor ?? 0),
        pendingMinor: Number(summaryRow.pendingMinor ?? 0),
        failedMinor: Number(summaryRow.failedMinor ?? 0),
        refundedMinor: Number(summaryRow.refundedMinor ?? 0),
      },
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        total: Number(countRow.total ?? 0),
        pages: Math.ceil(Number(countRow.total ?? 0) / filters.pageSize),
      },
      records: records.rows.map((record) => ({
        paymentReference: String(record.id),
        providerReference: record.providerReference ? String(record.providerReference) : null,
        orderReference: String(record.orderNumber),
        restaurant: String(record.restaurantNameSnapshot),
        paymentMethod: String(record.paymentMethod),
        amountMinor: Number(record.amountMinor),
        currency: String(record.currency),
        paymentStatus: String(record.paymentStatus),
        orderStatus: String(record.orderStatus),
        createdAt: new Date(String(record.paymentCreatedAt)).toISOString(),
        updatedAt: new Date(String(record.paymentUpdatedAt)).toISOString(),
        amountMatchesOrder: Number(record.amountMinor) === Number(record.orderTotalMinor),
        currencyMatchesOrder: String(record.currency) === String(record.orderCurrency),
      })),
      reconciliation: {
        amountOrCurrencyMismatches: Number(reconciliationRow.amountOrCurrencyMismatches ?? 0),
        capturedOnClosedOrders: Number(reconciliationRow.capturedOnClosedOrders ?? 0),
        refundStateMismatches: Number(reconciliationRow.refundStateMismatches ?? 0),
      },
      cod: {
        orderCount: Number(codRow.orderCount ?? 0),
        orderValueMinor: Number(codRow.orderValueMinor ?? 0),
        deliveredCount: Number(codRow.deliveredCount ?? 0),
        cancelledCount: Number(codRow.cancelledCount ?? 0),
        collectionStatus: "UNAVAILABLE" as const,
      },
    };
  }

  async adminSettlementReadiness(filters: {
    from: Date;
    to: Date;
    page: number;
    pageSize: number;
    restaurantId?: string;
  }) {
    const conditions = [`o."createdAt" >= $1`, `o."createdAt" < $2`];
    const values: unknown[] = [filters.from, filters.to];
    if (filters.restaurantId) {
      values.push(filters.restaurantId);
      conditions.push(`o."restaurantId" = $${values.length}`);
    }
    const where = conditions.join(" AND ");
    const offset = (filters.page - 1) * filters.pageSize;
    const [count, merchants] = await Promise.all([
      this.pool.query(
        `SELECT COUNT(*)::int AS "total" FROM (
           SELECT o."restaurantId" FROM "Order" o
           WHERE ${where} GROUP BY o."restaurantId"
         ) merchant_scope`,
        values,
      ),
      this.pool.query(
        `WITH merchant_orders AS (
           SELECT
             o."id", o."restaurantId", o."restaurantNameSnapshot", o."status" AS "orderStatus",
             o."paymentMethod", o."paymentState", o."currency" AS "orderCurrency",
             o."subtotalMinor", o."discountMinor", o."totalMinor", o."platformFeeMinor"
           FROM "Order" o WHERE ${where}
         ), payment_rollup AS (
           SELECT
             mo.*,
             COUNT(p."id") FILTER (WHERE p."status" = 'CAPTURED')::int AS "capturedAttempts",
             COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" = 'CAPTURED'), 0)::int AS "capturedMinor",
             COUNT(p."id") FILTER (WHERE p."status" = 'CAPTURED' AND p."currency" <> mo."orderCurrency")::int AS "capturedCurrencyMismatch",
             COUNT(p."id") FILTER (WHERE p."status" IN ('PENDING', 'AUTHORIZED', 'CREATED'))::int AS "pendingAttempts",
             COUNT(p."id") FILTER (WHERE p."status" = 'FAILED')::int AS "failedAttempts",
             COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status" = 'REFUNDED'), 0)::int AS "refundedMinor"
           FROM merchant_orders mo
           LEFT JOIN "Payment" p ON p."orderId" = mo."id"
           GROUP BY mo."id", mo."restaurantId", mo."restaurantNameSnapshot", mo."orderStatus",
             mo."paymentMethod", mo."paymentState", mo."orderCurrency", mo."subtotalMinor", mo."discountMinor",
             mo."totalMinor", mo."platformFeeMinor"
         )
         SELECT
           "restaurantId", "restaurantNameSnapshot",
           COUNT(*)::int AS "orderCount",
           COALESCE(SUM("capturedMinor") FILTER (WHERE "capturedAttempts" = 1 AND "capturedMinor" = "totalMinor" AND "capturedCurrencyMismatch" = 0 AND "orderCurrency" = 'INR' AND "orderStatus" NOT IN ('CANCELLED', 'REJECTED')), 0)::int AS "eligibleCapturedMinor",
           COALESCE(SUM("platformFeeMinor") FILTER (WHERE "capturedAttempts" = 1 AND "capturedMinor" = "totalMinor" AND "capturedCurrencyMismatch" = 0 AND "orderStatus" NOT IN ('CANCELLED', 'REJECTED') AND "paymentState" = 'CAPTURED'), 0)::int AS "recordedPlatformFeeMinor",
           COALESCE(SUM("refundedMinor"), 0)::int AS "recordedRefundMinor",
           COALESCE(SUM("totalMinor") FILTER (WHERE "paymentMethod" = 'COD' AND "orderStatus" NOT IN ('CANCELLED', 'REJECTED')), 0)::int AS "codAwaitingCollectionMinor",
           COUNT(*) FILTER (WHERE "paymentMethod" = 'COD' AND "orderStatus" = 'DELIVERED')::int AS "deliveredCodCount",
           COUNT(*) FILTER (WHERE "capturedAttempts" = 0 AND "paymentMethod" <> 'COD')::int AS "uncapturedOnlineCount",
           COUNT(*) FILTER (WHERE "capturedAttempts" > 1)::int AS "duplicateCapturedOrderCount",
           COUNT(*) FILTER (WHERE "capturedAttempts" = 1 AND "capturedMinor" <> "totalMinor")::int AS "amountMismatchCount",
           COALESCE(SUM("capturedCurrencyMismatch"), 0)::int AS "currencyMismatchCount",
           COUNT(*) FILTER (WHERE "paymentState" = 'REFUNDED' AND "refundedMinor" = 0)::int AS "refundEvidenceMissingCount",
           COALESCE(SUM(GREATEST(0, "subtotalMinor" - "discountMinor" - "platformFeeMinor" - LEAST(GREATEST(0,"subtotalMinor" - "discountMinor"), "refundedMinor"))) FILTER (WHERE "paymentMethod" <> 'COD' AND "capturedAttempts" = 1 AND "capturedMinor" = "totalMinor" AND "capturedCurrencyMismatch" = 0 AND "orderStatus" NOT IN ('CANCELLED','REJECTED')), 0)::int AS "eligiblePayableMinor"
         FROM payment_rollup
         GROUP BY "restaurantId", "restaurantNameSnapshot"
         ORDER BY "restaurantNameSnapshot" ASC
         LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
        [...values, filters.pageSize, offset],
      ),
    ]);
    const countRow = count.rows[0] as Row;
    return {
      pagination: {
        page: filters.page,
        pageSize: filters.pageSize,
        total: Number(countRow.total ?? 0),
        pages: Math.ceil(Number(countRow.total ?? 0) / filters.pageSize),
      },
      merchants: merchants.rows.map((row) => {
        const exclusions = [];
        if (Number(row.uncapturedOnlineCount ?? 0) > 0)
          exclusions.push("Pending or failed online payments");
        if (Number(row.duplicateCapturedOrderCount ?? 0) > 0)
          exclusions.push("Multiple captured attempts for an order");
        if (Number(row.amountMismatchCount ?? 0) > 0)
          exclusions.push("Captured amount differs from order total");
        if (Number(row.currencyMismatchCount ?? 0) > 0)
          exclusions.push("Currency is not the supported INR order currency");
        if (Number(row.refundEvidenceMissingCount ?? 0) > 0)
          exclusions.push("Refund state lacks a recorded amount");
        if (Number(row.eligiblePayableMinor ?? 0) === 0)
          exclusions.push("Settlement rule, COD collection, and payout history are not recorded");
        return {
          restaurantId: String(row.restaurantId),
          restaurant: String(row.restaurantNameSnapshot),
          orderCount: Number(row.orderCount ?? 0),
          eligibleCapturedMinor: Number(row.eligibleCapturedMinor ?? 0),
          recordedPlatformFeeMinor: Number(row.recordedPlatformFeeMinor ?? 0),
          recordedRefundMinor: Number(row.recordedRefundMinor ?? 0),
          codAwaitingCollectionMinor: Number(row.codAwaitingCollectionMinor ?? 0),
          deliveredCodCount: Number(row.deliveredCodCount ?? 0),
          exclusions,
          exclusionCounts: {
            uncapturedOnline: Number(row.uncapturedOnlineCount ?? 0),
            duplicateCaptured: Number(row.duplicateCapturedOrderCount ?? 0),
            amountMismatch: Number(row.amountMismatchCount ?? 0),
            currencyMismatch: Number(row.currencyMismatchCount ?? 0),
            refundEvidenceMissing: Number(row.refundEvidenceMissingCount ?? 0),
          },
          payable: Number(row.eligiblePayableMinor ?? 0) > 0
            ? { status: "AVAILABLE" as const, amountMinor: Number(row.eligiblePayableMinor ?? 0), currency: "INR", reason: "Eligible orders have captured payment or recorded COD collection." }
            : { status: "UNAVAILABLE" as const, reason: "Settlement rule, merchant entitlement, COD collection, and payout history are not established." },
        };
      }),
    };
  }

  async recordCodCollection(input: {
    orderId: string;
    amountMinor: number;
    currency: string;
    evidenceType: string;
    evidenceReference?: string;
    notes?: string;
    actorUserId: string;
  }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(`SELECT * FROM "Order" WHERE ("id"::text = $1 OR "orderNumber" = $1) FOR UPDATE`, [input.orderId]);
      const order = orderResult.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      if (order.paymentMethod !== "COD") throw new BadRequestException("Only COD orders can have collection evidence.");
      if (String(order.currency) !== input.currency || Number(order.totalMinor) !== input.amountMinor) {
        throw new BadRequestException("Collected amount and currency must match the order total.");
      }
      const id = randomUUID();
      const result = await client.query(`INSERT INTO "CodCollection" ("id","orderId","amountMinor","currency","status","evidenceType","evidenceReference","collectedAt","recordedByUserId","notes","updatedAt") VALUES ($1,$2,$3,$4,'COLLECTED',$5,$6,NOW(),$7,$8,NOW()) ON CONFLICT ("orderId") DO UPDATE SET "amountMinor"=EXCLUDED."amountMinor","currency"=EXCLUDED."currency","status"='COLLECTED',"evidenceType"=EXCLUDED."evidenceType","evidenceReference"=EXCLUDED."evidenceReference","collectedAt"=NOW(),"recordedByUserId"=EXCLUDED."recordedByUserId","notes"=EXCLUDED."notes","updatedAt"=NOW() RETURNING *`, [id, order.id, input.amountMinor, input.currency, input.evidenceType, input.evidenceReference ?? null, input.actorUserId, input.notes ?? null]);
      await this.postJournal(client, { sourceType: "COD_COLLECTION", sourceId: String(order.id), sourceEventId: String(result.rows[0].id), postingReason: "COD_COLLECTED", currency: input.currency, lines: [{ accountCode: "CASH_ON_DELIVERY", debitMinor: input.amountMinor, orderId: String(order.id), restaurantId: String(order.restaurantId) }, { accountCode: "MERCHANT_PAYABLE", creditMinor: input.amountMinor, orderId: String(order.id), restaurantId: String(order.restaurantId) }] });
      await client.query("COMMIT");
      return this.safe(result.rows[0] as Row);
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }

  async createSettlementBatch(input: { restaurantId: string; from: Date; to: Date; actorUserId: string }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const orders = await client.query(`WITH captured AS (SELECT p."orderId", COUNT(*) FILTER (WHERE p."status"='CAPTURED') AS captures, COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status"='CAPTURED'),0) AS captured, COALESCE(SUM(p."amountMinor") FILTER (WHERE p."status"='REFUNDED'),0) AS refunds FROM "Payment" p GROUP BY p."orderId") SELECT o.*, COALESCE(c.captures,0)::int AS captures, COALESCE(c.captured,0)::int AS captured, COALESCE(c.refunds,0)::int AS refunds, cc."status" AS "codStatus", cc."amountMinor" AS "codAmount" FROM "Order" o LEFT JOIN captured c ON c."orderId"=o."id" LEFT JOIN "CodCollection" cc ON cc."orderId"=o."id" WHERE o."restaurantId"=$1 AND o."createdAt">=$2 AND o."createdAt"<$3 AND o."status" NOT IN ('CANCELLED','REJECTED') AND ((o."paymentMethod" <> 'COD' AND c.captures=1 AND c.captured=o."totalMinor" AND o."paymentState"='CAPTURED') OR (o."paymentMethod"='COD' AND cc."status"='COLLECTED' AND cc."amountMinor"=o."totalMinor")) ORDER BY o."createdAt" ASC`, [input.restaurantId, input.from, input.to]);
      if (orders.rows.length === 0) throw new ConflictException("No eligible orders are available for this settlement period.");
      const currency = String(orders.rows[0].currency);
      const totals = orders.rows.reduce((sum, row) => { const gross = Math.max(0, Number(row.subtotalMinor) - Number(row.discountMinor)); const refund = Math.min(gross, Number(row.refunds ?? 0)); const fee = Number(row.platformFeeMinor); sum.gross += gross; sum.fee += fee; sum.refunds += refund; sum.cod += row.codStatus === "COLLECTED" ? Number(row.codAmount) : 0; sum.net += Math.max(0, gross - fee - refund); return sum; }, { gross: 0, fee: 0, refunds: 0, cod: 0, net: 0 });
      const batchId = randomUUID();
      await client.query(`INSERT INTO "SettlementBatch" ("id","restaurantId","periodFrom","periodTo","currency","grossMinor","platformFeeMinor","refundsMinor","codCollectedMinor","netPayableMinor","createdByUserId","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())`, [batchId, input.restaurantId, input.from, input.to, currency, totals.gross, totals.fee, totals.refunds, totals.cod, totals.net, input.actorUserId]);
      for (const row of orders.rows) { const gross = Math.max(0, Number(row.subtotalMinor) - Number(row.discountMinor)); const refund = Math.min(gross, Number(row.refunds ?? 0)); await client.query(`INSERT INTO "SettlementBatchLine" ("id","batchId","orderId","grossMinor","platformFeeMinor","refundMinor","codCollectedMinor","netPayableMinor") VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [randomUUID(), batchId, row.id, gross, Number(row.platformFeeMinor), refund, row.codStatus === "COLLECTED" ? Number(row.codAmount) : 0, Math.max(0, gross - Number(row.platformFeeMinor) - refund)]); }
      const journalId = randomUUID();
      await this.postJournal(client, { sourceType: "SETTLEMENT_BATCH", sourceId: batchId, sourceEventId: batchId, postingReason: "BATCH_CREATED", currency, journalId, lines: [{ accountCode: "MERCHANT_PAYABLE", debitMinor: totals.net, restaurantId: input.restaurantId }, { accountCode: "PAYOUT_CLEARING", creditMinor: totals.net, restaurantId: input.restaurantId }] });
      await client.query(`UPDATE "SettlementBatch" SET "journalId"=$1,"updatedAt"=NOW() WHERE "id"=$2`, [journalId, batchId]);
      await this.platformAudit(client, input.actorUserId, "SETTLEMENT_BATCH_CREATED", "SettlementBatch", batchId, {
        restaurantId: input.restaurantId, periodFrom: input.from.toISOString(), periodTo: input.to.toISOString(),
        grossMinor: totals.gross, platformFeeMinor: totals.fee, refundsMinor: totals.refunds,
        codCollectedMinor: totals.cod, netPayableMinor: totals.net, orderCount: orders.rows.length,
      });
      await client.query("COMMIT");
      return { id: batchId, status: "DRAFT", ...totals, currency, orderCount: orders.rows.length };
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }

  async listSettlementBatches(filters: { restaurantId?: string; status?: string; page: number; pageSize: number }) {
    const clauses: string[] = [];
    const values: unknown[] = [];
    if (filters.restaurantId) { values.push(filters.restaurantId); clauses.push(`b."restaurantId" = $${values.length}`); }
    if (filters.status) { values.push(filters.status); clauses.push(`b."status" = $${values.length}`); }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const offset = (filters.page - 1) * filters.pageSize;
    const count = await this.pool.query(`SELECT COUNT(*)::int AS total FROM "SettlementBatch" b ${where}`, values);
    const rows = await this.pool.query(`SELECT b.*, r."displayName" AS restaurant FROM "SettlementBatch" b JOIN "Restaurant" r ON r."id"=b."restaurantId" ${where} ORDER BY b."createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`, [...values, filters.pageSize, offset]);
    const total = Number((count.rows[0] as Row).total ?? 0);
    return { pagination: { page: filters.page, pageSize: filters.pageSize, total, pages: Math.ceil(total / filters.pageSize) }, batches: rows.rows.map((row) => this.safe(row as Row)) };
  }

  async approveSettlementBatch(batchId: string, actorUserId: string, reason: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const selected = await client.query(`SELECT * FROM "SettlementBatch" WHERE "id"=$1 FOR UPDATE`, [batchId]);
      const batch = selected.rows[0] as Row | undefined;
      if (!batch) throw new NotFoundException("Settlement batch not found.");
      if (batch.status !== "DRAFT") throw new ConflictException("Only a draft settlement batch can be approved.");
      if (String(batch.createdByUserId) === actorUserId) {
        throw new ConflictException("A different Admin must approve the settlement batch than the Admin who created it.");
      }
      const result = await client.query(`UPDATE "SettlementBatch" SET "status"='APPROVED',"approvedByUserId"=$2,"approvedAt"=NOW(),"updatedAt"=NOW() WHERE "id"=$1 RETURNING *`, [batchId, actorUserId]);
      await this.platformAudit(client, actorUserId, "SETTLEMENT_BATCH_APPROVED", "SettlementBatch", batchId, {
        reason, createdByUserId: String(batch.createdByUserId), netPayableMinor: Number(batch.netPayableMinor), currency: String(batch.currency),
      });
      await client.query("COMMIT");
      return this.safe(result.rows[0] as Row);
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }

  async markSettlementPaid(batchId: string, actorUserId: string, externalPayoutReference: string, reason: string) {
    if (!externalPayoutReference.trim()) throw new BadRequestException("An external payout reference is required.");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const selected = await client.query(`SELECT * FROM "SettlementBatch" WHERE "id"=$1 FOR UPDATE`, [batchId]);
      const batch = selected.rows[0] as Row | undefined;
      if (!batch) throw new NotFoundException("Settlement batch not found.");
      if (batch.status !== "APPROVED") throw new ConflictException("Only an approved settlement batch can be marked paid.");
      if (String(batch.approvedByUserId) === actorUserId) {
        throw new ConflictException("A different Admin must record payout evidence than the Admin who approved the batch.");
      }
      const result = await client.query(`UPDATE "SettlementBatch" SET "status"='PAID',"externalPayoutReference"=$2,"paidAt"=NOW(),"updatedAt"=NOW() WHERE "id"=$1 RETURNING *`, [batchId, externalPayoutReference.trim()]);
      await this.platformAudit(client, actorUserId, "SETTLEMENT_BATCH_PAYOUT_RECORDED", "SettlementBatch", batchId, {
        reason, externalPayoutReference: externalPayoutReference.trim(), netPayableMinor: Number(batch.netPayableMinor), currency: String(batch.currency),
        approvedByUserId: String(batch.approvedByUserId),
      });
      await client.query("COMMIT");
      return this.safe(result.rows[0] as Row);
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }

  private async platformAudit(client: PoolClient, actorUserId: string, eventType: string, entityType: string, entityId: string, changes: Record<string, unknown>) {
    await client.query(`INSERT INTO "PlatformAuditEvent" ("id","actorUserId","eventType","entityType","entityId","changes") VALUES ($1,$2,$3,$4,$5,$6::jsonb)`, [randomUUID(), actorUserId, eventType, entityType, entityId, JSON.stringify(changes)]);
  }

  private async postJournal(client: PoolClient, input: { sourceType: string; sourceId: string; sourceEventId: string; postingReason: string; currency: string; journalId?: string; lines: Array<{ accountCode: string; debitMinor?: number; creditMinor?: number; orderId?: string; restaurantId?: string }> }) {
    const journalId = input.journalId ?? randomUUID();
    await client.query(`INSERT INTO "AccountingJournal" ("id","sourceType","sourceId","sourceEventId","postingReason","currency") VALUES ($1,$2,$3,$4,$5,$6)`, [journalId, input.sourceType, input.sourceId, input.sourceEventId, input.postingReason, input.currency]);
    for (const line of input.lines) await client.query(`INSERT INTO "AccountingJournalLine" ("id","journalId","accountCode","debitMinor","creditMinor","currency","orderId","restaurantId") VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [randomUUID(), journalId, line.accountCode, line.debitMinor ?? 0, line.creditMinor ?? 0, input.currency, line.orderId ?? null, line.restaurantId ?? null]);
    return journalId;
  }

  async processWebhook(provider: string, input: ProviderWebhookInput, rawPayload: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const duplicate = await client.query(
        `SELECT p.* FROM "PaymentWebhookEvent" event JOIN "Payment" p ON p."id" = event."paymentId"
         WHERE event."provider" = $1 AND event."providerEventId" = $2`,
        [provider, input.eventId],
      );
      if (duplicate.rows[0]) {
        await client.query("COMMIT");
        return { duplicate: true, payment: this.safe(duplicate.rows[0] as Row) };
      }
      const result = await client.query(
        `SELECT * FROM "Payment" WHERE "provider" = $1 AND "providerReference" = $2 FOR UPDATE`,
        [provider, input.providerReference],
      );
      const payment = result.rows[0] as Row | undefined;
      if (!payment) throw new BadRequestException("Payment webhook could not be correlated.");
      if (
        Number(payment.amountMinor) !== input.amountMinor ||
        payment.currency !== input.currency
      ) {
        throw new BadRequestException("Payment webhook amount or currency is invalid.");
      }
      const target = assertPaymentTransition(payment.status as PaymentStatus, input.status);
      await client.query(
        `INSERT INTO "PaymentWebhookEvent" (
          "id", "paymentId", "provider", "providerEventId", "eventType", "payloadHash"
        ) VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          randomUUID(),
          payment.id,
          provider,
          input.eventId,
          input.eventType,
          createHash("sha256").update(rawPayload).digest("hex"),
        ],
      );
      await client.query(
        `UPDATE "Payment" SET "status" = $1, "failureCode" = $2, "failureMessage" = $3, "updatedAt" = NOW() WHERE "id" = $4`,
        [target, input.failureCode ?? null, input.failureMessage ?? null, payment.id],
      );
      await client.query(
        `UPDATE "Order" SET "paymentState" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
        [target, payment.orderId],
      );
      await this.audit(
        client,
        String(payment.id),
        null,
        `PAYMENT_${target}`,
        payment.status as PaymentStatus,
        target,
        input.eventId,
      );
      await client.query("COMMIT");
      return {
        duplicate: false,
        payment: await this.paymentById(String(payment.id)),
      };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async paymentById(paymentId: string) {
    const result = await this.pool.query(`SELECT * FROM "Payment" WHERE "id" = $1`, [paymentId]);
    return this.safe(result.rows[0] as Row);
  }

  private async findByIdempotency(customerId: string, idempotencyKey: string) {
    const result = await this.pool.query(
      `SELECT * FROM "Payment" WHERE "customerId" = $1 AND "idempotencyKey" = $2`,
      [customerId, idempotencyKey],
    );
    return result.rows[0] ? this.safe(result.rows[0] as Row) : null;
  }

  private async audit(
    client: PoolClient,
    paymentId: string,
    actorUserId: string | null,
    eventType: string,
    fromStatus: PaymentStatus | null,
    toStatus: PaymentStatus,
    providerEventId: string | null,
  ) {
    await client.query(
      `INSERT INTO "PaymentAuditEvent" (
        "id", "paymentId", "actorUserId", "eventType", "fromStatus", "toStatus", "providerEventId"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [randomUUID(), paymentId, actorUserId, eventType, fromStatus, toStatus, providerEventId],
    );
  }

  private safe(row: Row) {
    const status = row.status as PaymentStatus;
    return {
      id: String(row.id),
      orderId: String(row.orderId),
      provider: String(row.provider),
      paymentMethod: String(row.paymentMethod),
      amountMinor: Number(row.amountMinor),
      currency: String(row.currency),
      status,
      normalizedStatus: normalizedPaymentLabel(status),
      retryable: status === "FAILED" || status === "CANCELLED",
      failure: row.failureCode
        ? {
            code: String(row.failureCode),
            message: String(row.failureMessage ?? "Payment failed."),
          }
        : null,
      createdAt: new Date(String(row.createdAt)).toISOString(),
      updatedAt: new Date(String(row.updatedAt)).toISOString(),
    };
  }
}
