import { randomUUID } from "node:crypto";
import { calculateAuthoritativeOrderTotals } from "@food-delivery/contracts";
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool, type PoolClient } from "pg";
import type { Environment } from "../config/environment";
import { normalizedPaymentLabel } from "../payments/payment.domain";
import { normalizeCustomizationOptions } from "../restaurants/restaurant.customizations";
import { effectiveOperationalStatus } from "../restaurants/restaurant.mapper";
import { assertOrderTransition, orderEventType, validateOrderCustomizations } from "./order.domain";
import type { PlaceOrderInput, RestaurantOrderStatus, ValidatedOrderLine } from "./order.types";

type Row = Record<string, unknown>;

function distanceKm(latitudeA: number, longitudeA: number, latitudeB: number, longitudeB: number) {
  const earthRadiusKm = 6371;
  const radians = (value: number) => (value * Math.PI) / 180;
  const dLat = radians(latitudeB - latitudeA);
  const dLng = radians(longitudeB - longitudeA);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(latitudeA)) * Math.cos(radians(latitudeB)) * Math.sin(dLng / 2) ** 2;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class OrderRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async place(customerId: string, input: PlaceOrderInput) {
    const existing = await this.findByIdempotency(customerId, input.idempotencyKey);
    if (existing) return existing;
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const restaurantResult = await client.query(
        `SELECT r.*, rl."locality" AS "restaurantLocality", rl."city" AS "restaurantCity",
                rl."latitude" AS "restaurantLatitude", rl."longitude" AS "restaurantLongitude"
         FROM "Restaurant" r
         LEFT JOIN LATERAL (
           SELECT "locality", "city", "latitude", "longitude" FROM "RestaurantLocation"
           WHERE "restaurantId" = r."id" ORDER BY "isPrimary" DESC, "createdAt" ASC LIMIT 1
         ) rl ON true
         WHERE (r."id"::text = $1 OR r."slug" = $1)
         FOR SHARE OF r`,
        [input.restaurantId],
      );
      const restaurant = restaurantResult.rows[0] as Row | undefined;
      if (!restaurant) throw new NotFoundException("Restaurant not found.");
      restaurant.operationalStatus = effectiveOperationalStatus(restaurant as never);
      if (
        restaurant.approvalStatus !== "APPROVED" ||
        restaurant.publicationStatus !== "PUBLISHED"
      ) {
        throw new BadRequestException("This restaurant is not accepting public orders.");
      }
      if (restaurant.operationalStatus !== "OPEN") {
        throw new ConflictException("This restaurant is currently unavailable.");
      }

      const addressResult = await client.query(
        `SELECT * FROM "DeliveryAddress" WHERE "id" = $1 AND "userId" = $2 FOR SHARE`,
        [input.deliveryAddressId, customerId],
      );
      const address = addressResult.rows[0] as Row | undefined;
      if (!address) throw new BadRequestException("Select a saved delivery address.");
      const restaurantLatitude = Number(restaurant.restaurantLatitude);
      const restaurantLongitude = Number(restaurant.restaurantLongitude);
      const customerLatitude = Number(address.latitude);
      const customerLongitude = Number(address.longitude);
      const deliveryRadiusKm = Number(restaurant.deliveryRadiusKm);
      if (
        Number.isFinite(restaurantLatitude) && Number.isFinite(restaurantLongitude) &&
        Number.isFinite(customerLatitude) && Number.isFinite(customerLongitude) &&
        Number.isFinite(deliveryRadiusKm) &&
        distanceKm(restaurantLatitude, restaurantLongitude, customerLatitude, customerLongitude) > deliveryRadiusKm
      ) {
        throw new BadRequestException(`This delivery address is outside the restaurant's ${deliveryRadiusKm} km delivery radius.`);
      }

      const menuItemIds = [...new Set(input.items.map((item) => item.menuItemId))];
      const itemsResult = await client.query(
        `SELECT mi.*, m."restaurantId", mc."publicationStatus" AS "categoryPublicationStatus"
         FROM "MenuItem" mi
         JOIN "MenuCategory" mc ON mc."id" = mi."categoryId"
         JOIN "Menu" m ON m."id" = mc."menuId"
         WHERE mi."id" = ANY($1::uuid[]) AND m."restaurantId" = $2
         FOR SHARE OF mi, mc, m`,
        [menuItemIds, restaurant.id],
      );
      const menuItems = new Map(
        (itemsResult.rows as Row[]).map((item) => [String(item.id), item] as const),
      );
      const lines = input.items.map((item): ValidatedOrderLine => {
        const current = menuItems.get(item.menuItemId);
        if (!current) throw new BadRequestException("A cart item is no longer on this menu.");
        if (
          current.publicationStatus !== "PUBLISHED" ||
          current.categoryPublicationStatus !== "PUBLISHED"
        ) {
          throw new ConflictException(`${String(current.name)} is no longer published.`);
        }
        if (current.availability !== "AVAILABLE") {
          throw new ConflictException(`${String(current.name)} is currently unavailable.`);
        }
        const groups = normalizeCustomizationOptions(current.customizationOptions) ?? [];
        const customizations = validateOrderCustomizations(groups, item.selections);
        const customizationTotalMinor = customizations.reduce(
          (total, customization) => total + customization.priceDeltaMinor,
          0,
        );
        const basePriceMinor = Number(current.priceMinor);
        const unitPriceMinor = basePriceMinor + customizationTotalMinor;
        return {
          menuItemId: item.menuItemId,
          name: String(current.name),
          imageUrl: (current.imageUrl as string | null) ?? null,
          dietaryType: current.dietaryType as ValidatedOrderLine["dietaryType"],
          basePriceMinor,
          quantity: item.quantity,
          customizations,
          customizationTotalMinor,
          unitPriceMinor,
          lineTotalMinor: unitPriceMinor * item.quantity,
        };
      });
      this.assertCoupon(input.couponCode, restaurant.businessType, lines);
      const contractTotals = calculateAuthoritativeOrderTotals({
        lineTotalsMinor: lines.map((line) => line.lineTotalMinor),
        deliveryFeeMinor: Number(restaurant.deliveryFeeMinor),
        couponCode: input.couponCode,
        restaurantBusinessType: restaurant.businessType as "RESTAURANT" | "HOTEL",
      });
      const rules = await client.query(`SELECT "kind","amountMinor","rateBasisPoints" FROM "PlatformFeeRule" WHERE "active"=true AND "startsAt"<=NOW() AND ("endsAt" IS NULL OR "endsAt">NOW()) AND "applicability" IN ('ALL','ORDER') ORDER BY "priority" ASC LIMIT 1`);
      const taxes = await client.query(`SELECT "kind","amountMinor","rateBasisPoints" FROM "PlatformTaxRule" WHERE "active"=true AND "startsAt"<=NOW() AND ("endsAt" IS NULL OR "endsAt">NOW()) AND "applicability" IN ('SUBTOTAL_AFTER_DISCOUNT','ORDER') ORDER BY "priority" ASC LIMIT 1`);
      const feeRule = rules.rows[0] as Row | undefined;
      const taxRule = taxes.rows[0] as Row | undefined;
      const taxableMinor = Math.max(0, contractTotals.subtotalMinor - contractTotals.discountMinor);
      const platformFeeMinor = feeRule ? String(feeRule.kind) === "PERCENT" ? Math.round((taxableMinor * Number(feeRule.rateBasisPoints ?? 0)) / 10000) : Number(feeRule.amountMinor ?? 0) : contractTotals.platformFeeMinor;
      const taxMinor = taxRule ? String(taxRule.kind) === "PERCENT" ? Math.round((taxableMinor * Number(taxRule.rateBasisPoints ?? 0)) / 10000) : Number(taxRule.amountMinor ?? 0) : contractTotals.taxMinor;
      const totals = { ...contractTotals, platformFeeMinor, taxMinor, finalTotalMinor: taxableMinor + contractTotals.deliveryFeeMinor + platformFeeMinor + taxMinor };
      if (totals.subtotalMinor < Number(restaurant.minimumOrderMinor)) {
        throw new BadRequestException("The restaurant minimum order has not been met.");
      }

      const orderId = randomUUID();
      const orderNumber = this.orderNumber();
      const peakDelayMinutes = this.peakDelay(restaurant.businessHours);
      await client.query(
        `INSERT INTO "Order" (
          "id", "orderNumber", "idempotencyKey", "customerId", "restaurantId",
          "restaurantNameSnapshot", "restaurantSlugSnapshot", "restaurantBusinessType",
          "restaurantAreaSnapshot", "status", "subtotalMinor", "discountMinor",
          "deliveryFeeMinor", "platformFeeMinor", "taxMinor", "totalMinor", "paymentMethod",
          "paymentState", "deliveryInstructions", "estimatedDeliveryMin", "estimatedDeliveryMax",
          "updatedAt"
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'PLACED',$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,NOW())`,
        [
          orderId,
          orderNumber,
          input.idempotencyKey,
          customerId,
          restaurant.id,
          restaurant.displayName,
          restaurant.slug,
          restaurant.businessType,
          [restaurant.restaurantLocality, restaurant.restaurantCity].filter(Boolean).join(", ") ||
            null,
          totals.subtotalMinor,
          totals.discountMinor,
          totals.deliveryFeeMinor,
          totals.platformFeeMinor,
          totals.taxMinor,
          totals.finalTotalMinor,
          input.paymentMethod,
          input.paymentMethod === "COD" ? "NOT_REQUIRED" : "PENDING",
          input.deliveryInstructions?.trim() || null,
          restaurant.deliveryEtaMin == null ? null : Number(restaurant.deliveryEtaMin) + peakDelayMinutes,
          restaurant.deliveryEtaMax == null ? null : Number(restaurant.deliveryEtaMax) + peakDelayMinutes,
        ],
      );
      for (const line of lines) await this.insertLine(client, orderId, line);
      await this.insertAddress(client, orderId, address);
      await client.query(
        `INSERT INTO "OrderStatusEvent" ("id", "orderId", "actorUserId", "eventType", "fromStatus", "toStatus")
         VALUES ($1,$2,$3,'ORDER_PLACED',NULL,'PLACED')`,
        [randomUUID(), orderId, customerId],
      );
      await client.query("COMMIT");
      return await this.customerOrder(customerId, orderNumber);
    } catch (error) {
      await client.query("ROLLBACK");
      if (this.isUniqueViolation(error)) {
        const duplicate = await this.findByIdempotency(customerId, input.idempotencyKey);
        if (duplicate) return duplicate;
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async customerOrders(customerId: string) {
    const result = await this.pool.query(
      `SELECT "orderNumber" FROM "Order" WHERE "customerId" = $1 ORDER BY "createdAt" DESC`,
      [customerId],
    );
    return Promise.all(result.rows.map((row) => this.customerOrder(customerId, row.orderNumber)));
  }

  async customerOrder(customerId: string, orderReference: string) {
    return this.hydrate(
      `WHERE o."customerId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)`,
      [customerId, orderReference],
    );
  }

  async partnerOrders(partnerUserId: string) {
    const result = await this.pool.query(
      `SELECT o."orderNumber" FROM "Order" o
       JOIN "Restaurant" r ON r."id" = o."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 ORDER BY o."createdAt" DESC`,
      [partnerUserId],
    );
    const hydrated = await Promise.allSettled(result.rows.map((row) => this.partnerOrder(partnerUserId, row.orderNumber)));
    return hydrated
      .filter((entry): entry is PromiseFulfilledResult<NonNullable<Awaited<ReturnType<OrderRepository["partnerOrder"]>>>> => entry.status === "fulfilled" && entry.value !== null)
      .map((entry) => entry.value);
  }

  async partnerOrder(partnerUserId: string, orderReference: string) {
    return this.hydrate(
      `JOIN "Merchant" owner ON owner."id" = r."merchantId"
       WHERE owner."userId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)`,
      [partnerUserId, orderReference],
    );
  }

  async adminOrder(orderReference: string) {
    const order = await this.hydrate(`WHERE o."orderNumber" = $1 OR o."id"::text = $1`, [
      orderReference,
    ]);
    if (!order) return null;
    const result = await this.pool.query(
      `SELECT o."id" AS "orderId", o."customerId", o."restaurantId",
              a."id" AS "assignmentId", a."status" AS "assignmentStatus",
              a."deliveryPartnerId"
       FROM "Order" o
       LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
       WHERE o."orderNumber" = $1 OR o."id"::text = $1`,
      [orderReference],
    );
    const row = result.rows[0] as Row | undefined;
    if (!row) return null;
    return {
      ...order,
      orderId: String(row.orderId),
      customerId: String(row.customerId),
      restaurantId: String(row.restaurantId),
      deliveryAssignment: row.assignmentId
        ? {
            id: String(row.assignmentId),
            status: String(row.assignmentStatus),
            deliveryPartnerId: row.deliveryPartnerId ? String(row.deliveryPartnerId) : null,
          }
        : null,
    };
  }

  async adminOrders(input: { page?: number; pageSize?: number; status?: string; search?: string } = {}) {
    const page = Math.max(1, Math.trunc(input.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, Math.trunc(input.pageSize ?? 25)));
    const offset = (page - 1) * pageSize;
    const status = input.status?.trim().toUpperCase() || null;
    const search = input.search?.trim() ? `%${input.search.trim()}%` : null;
    const [rows, count] = await Promise.all([
      this.pool.query(
        `SELECT o."id", o."orderNumber", o."status", o."paymentState", o."paymentMethod",
                o."currency", o."totalMinor", o."createdAt", o."updatedAt",
                o."restaurantNameSnapshot" AS "restaurantName", u."displayName" AS "customerName",
                a."status" AS "assignmentStatus", a."deliveryPartnerId",
                courier."displayName" AS "courierName"
         FROM "Order" o
         JOIN "User" u ON u."id" = o."customerId"
         LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
         LEFT JOIN "User" courier ON courier."id" = a."deliveryPartnerId"
         WHERE ($1::text IS NULL OR o."status"::text = $1)
           AND ($2::text IS NULL OR o."orderNumber" ILIKE $2 OR o."restaurantNameSnapshot" ILIKE $2
                OR u."displayName" ILIKE $2 OR courier."displayName" ILIKE $2)
         ORDER BY o."createdAt" DESC LIMIT $3 OFFSET $4`,
        [status, search, pageSize, offset],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS total FROM "Order" o
         JOIN "User" u ON u."id" = o."customerId"
         LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
         LEFT JOIN "User" courier ON courier."id" = a."deliveryPartnerId"
         WHERE ($1::text IS NULL OR o."status"::text = $1)
           AND ($2::text IS NULL OR o."orderNumber" ILIKE $2 OR o."restaurantNameSnapshot" ILIKE $2
                OR u."displayName" ILIKE $2 OR courier."displayName" ILIKE $2)`,
        [status, search],
      ),
    ]);
    return { page, pageSize, total: Number(count.rows[0]?.total ?? 0), records: rows.rows };
  }

  async adminReassignPartner(orderReference: string, deliveryPartnerId: string, actorId: string, reason: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(
        `SELECT o."id", o."orderNumber", o."status" FROM "Order" o
         WHERE o."orderNumber" = $1 OR o."id"::text = $1 FOR UPDATE`,
        [orderReference],
      );
      const order = orderResult.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      if (!["READY_FOR_PICKUP", "ASSIGNED"].includes(String(order.status))) {
        throw new ConflictException("A courier can only be reassigned before pickup.");
      }
      const assignmentResult = await client.query(
        `SELECT "id", "status", "deliveryPartnerId" FROM "DeliveryAssignment" WHERE "orderId" = $1 FOR UPDATE`,
        [order.id],
      );
      const assignment = assignmentResult.rows[0] as Row | undefined;
      if (!assignment || !["AVAILABLE", "ASSIGNED"].includes(String(assignment.status))) {
        throw new ConflictException("This order has no dispatchable delivery assignment.");
      }
      const partnerResult = await client.query(
        `SELECT u."id", d."approvalStatus", d."isOnline", d."lastSeenAt"
         FROM "User" u JOIN "DeliveryPartnerApplication" d ON d."userId" = u."id"
         WHERE u."id" = $1 AND u."role" = 'DELIVERY_PARTNER' AND u."status" = 'ACTIVE'
         FOR UPDATE OF u, d`,
        [deliveryPartnerId],
      );
      const partner = partnerResult.rows[0] as Row | undefined;
      if (!partner) throw new NotFoundException("Active delivery partner not found.");
      if (partner.approvalStatus !== "APPROVED" || !partner.isOnline || !partner.lastSeenAt || new Date(String(partner.lastSeenAt)).getTime() <= Date.now() - 120_000) {
        throw new ConflictException("Choose an approved partner who is currently online.");
      }
      if (String(assignment.deliveryPartnerId ?? "") === deliveryPartnerId) {
        throw new ConflictException("This partner is already assigned to the order.");
      }
      const eligibility = await client.query(
        `SELECT EXISTS (
           SELECT 1 FROM "DeliveryAssignment" active
           WHERE active."deliveryPartnerId" = $1
             AND active."status" IN ('ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')
             AND active."orderId" <> $2
         ) AS "hasActiveAssignment"`,
        [deliveryPartnerId, order.id],
      );
      const eligible = eligibility.rows[0] as Row;
      if (eligible.hasActiveAssignment) throw new ConflictException("The partner already has an active delivery.");

      const previousPartnerId = assignment.deliveryPartnerId ? String(assignment.deliveryPartnerId) : null;
      const fromStatus = String(assignment.status);
      await client.query(
        `UPDATE "DeliveryAssignment" SET "deliveryPartnerId" = $1, "status" = 'ASSIGNED', "acceptedAt" = NOW(), "updatedAt" = NOW()
         WHERE "id" = $2`,
        [deliveryPartnerId, assignment.id],
      );
      if (order.status === "READY_FOR_PICKUP") {
        await client.query(`UPDATE "Order" SET "status" = 'ASSIGNED', "updatedAt" = NOW() WHERE "id" = $1`, [order.id]);
        await client.query(
          `INSERT INTO "OrderStatusEvent" ("id","orderId","actorUserId","eventType","fromStatus","toStatus")
           VALUES ($1,$2,$3,'DELIVERY_PARTNER_ASSIGNED','READY_FOR_PICKUP','ASSIGNED')`,
          [randomUUID(), order.id, actorId],
        );
      }
      await client.query(
        `INSERT INTO "DeliveryAssignmentEvent" ("id","assignmentId","actorUserId","idempotencyKey","eventType","fromStatus","toStatus")
         VALUES ($1,$2,$3,$4,'ADMIN_REASSIGNED',$5,'ASSIGNED')`,
        [randomUUID(), assignment.id, actorId, randomUUID(), fromStatus],
      );
      await client.query(
        `INSERT INTO "PlatformAuditEvent" ("id","actorUserId","eventType","entityType","entityId","changes")
         VALUES ($1,$2,'DELIVERY_PARTNER_REASSIGNED','DeliveryAssignment',$3,$4::jsonb)`,
        [randomUUID(), actorId, String(assignment.id), JSON.stringify({ orderNumber: order.orderNumber, previousPartnerId, deliveryPartnerId, reason })],
      );
      await client.query("COMMIT");
      return this.adminOrder(String(order.orderNumber));
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async adminOverrideEta(orderReference: string, actorId: string, input: { minMinutes: number; maxMinutes: number; reason: string }) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT "id","orderNumber","status","estimatedDeliveryMin","estimatedDeliveryMax" FROM "Order"
         WHERE "orderNumber"=$1 OR "id"::text=$1 FOR UPDATE`, [orderReference],
      );
      const order = result.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      if (["DELIVERED", "CANCELLED", "REJECTED"].includes(String(order.status))) {
        throw new ConflictException("ETA cannot be changed for a completed or cancelled order.");
      }
      const previous = { minMinutes: order.estimatedDeliveryMin == null ? null : Number(order.estimatedDeliveryMin), maxMinutes: order.estimatedDeliveryMax == null ? null : Number(order.estimatedDeliveryMax) };
      await client.query(`UPDATE "Order" SET "estimatedDeliveryMin"=$1,"estimatedDeliveryMax"=$2,"updatedAt"=NOW() WHERE "id"=$3`, [input.minMinutes, input.maxMinutes, order.id]);
      await client.query(`INSERT INTO "PlatformAuditEvent" ("id","actorUserId","eventType","entityType","entityId","changes") VALUES ($1,$2,'ORDER_ETA_OVERRIDDEN','Order',$3,$4::jsonb)`, [randomUUID(), actorId, String(order.id), JSON.stringify({ orderNumber: order.orderNumber, status: order.status, before: previous, after: { minMinutes: input.minMinutes, maxMinutes: input.maxMinutes }, reason: input.reason })]);
      await client.query("COMMIT");
      return this.adminOrder(String(order.orderNumber));
    } catch (error) { await client.query("ROLLBACK"); throw error; } finally { client.release(); }
  }

  async transitionPartnerOrder(
    partnerUserId: string,
    orderReference: string,
    target: RestaurantOrderStatus,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT o."id", o."status", o."paymentMethod", o."paymentState" FROM "Order" o
         JOIN "Restaurant" r ON r."id" = o."restaurantId"
         JOIN "Merchant" m ON m."id" = r."merchantId"
         WHERE m."userId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)
         FOR UPDATE OF o`,
        [partnerUserId, orderReference],
      );
      const row = result.rows[0] as Row | undefined;
      if (!row) throw new NotFoundException("Order not found.");
      const current = row.status as RestaurantOrderStatus;
      assertOrderTransition(current, target);
      if (target === "ACCEPTED" && row.paymentMethod !== "COD" && row.paymentState !== "CAPTURED") {
        throw new ConflictException("Online payment must be captured before accepting this order.");
      }
      await client.query(`UPDATE "Order" SET "status" = $1, "updatedAt" = NOW() WHERE "id" = $2`, [
        target,
        row.id,
      ]);
      await client.query(
        `INSERT INTO "OrderStatusEvent" ("id", "orderId", "actorUserId", "eventType", "fromStatus", "toStatus")
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [randomUUID(), row.id, partnerUserId, orderEventType(target), current, target],
      );
      if (target === "READY_FOR_PICKUP") {
        await client.query(
          `INSERT INTO "DeliveryAssignment" ("id", "orderId", "status", "updatedAt")
           VALUES ($1, $2, 'AVAILABLE', NOW())
           ON CONFLICT ("orderId") DO NOTHING`,
          [randomUUID(), row.id],
        );
      }
      await client.query("COMMIT");
      return await this.partnerOrder(partnerUserId, orderReference);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async assignPartnerDelivery(partnerUserId: string, orderReference: string, deliveryPartnerId: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const orderResult = await client.query(
        `SELECT o."id", o."status"
         FROM "Order" o
         JOIN "Restaurant" r ON r."id" = o."restaurantId"
         JOIN "Merchant" m ON m."id" = r."merchantId"
         WHERE m."userId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)
         FOR UPDATE OF o`,
        [partnerUserId, orderReference],
      );
      const order = orderResult.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      if (order.status !== "READY_FOR_PICKUP") {
        throw new ConflictException("The order must be ready for pickup before assignment.");
      }
      const partnerResult = await client.query(
        `SELECT "id" FROM "User" WHERE "id" = $1 AND "role" = 'DELIVERY_PARTNER' AND "status" = 'ACTIVE' FOR UPDATE`,
        [deliveryPartnerId],
      );
      if (!partnerResult.rows[0]) throw new NotFoundException("Delivery partner not found.");
      const assignmentResult = await client.query(
        `SELECT "id", "status", "deliveryPartnerId" FROM "DeliveryAssignment" WHERE "orderId" = $1 FOR UPDATE`,
        [order.id],
      );
      const assignment = assignmentResult.rows[0] as Row | undefined;
      if (!assignment) throw new NotFoundException("Delivery assignment is not ready.");
      if (assignment.status !== "AVAILABLE" || assignment.deliveryPartnerId) {
        throw new ConflictException("This order is already assigned.");
      }
      await client.query(
        `UPDATE "DeliveryAssignment" SET "deliveryPartnerId" = $1, "status" = 'ASSIGNED', "acceptedAt" = NOW(), "updatedAt" = NOW() WHERE "id" = $2`,
        [deliveryPartnerId, assignment.id],
      );
      await client.query(
        `INSERT INTO "DeliveryAssignmentEvent" ("id", "assignmentId", "actorUserId", "idempotencyKey", "eventType", "fromStatus", "toStatus")
         VALUES ($1,$2,$3,$4,'ASSIGNED','AVAILABLE','ASSIGNED')`,
        [randomUUID(), assignment.id, partnerUserId, randomUUID()],
      );
      await client.query("COMMIT");
      return await this.partnerOrder(partnerUserId, orderReference);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async cancelCustomerOrder(customerId: string, orderReference: string, reason: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT "id", "status", "createdAt" FROM "Order"
         WHERE "customerId" = $1 AND ("orderNumber" = $2 OR "id"::text = $2) FOR UPDATE`,
        [customerId, orderReference],
      );
      const row = result.rows[0] as Row | undefined;
      if (!row) throw new NotFoundException("Order not found.");
      const current = row.status as RestaurantOrderStatus;
      assertOrderTransition(current, "CANCELLED");
      const policy = await client.query(
        `SELECT "customerCancellationWindowMinutes", "customerPreparationCancellationWindowMinutes"
         FROM "PlatformConfiguration" LIMIT 1`,
      );
      const windowMinutes = Math.max(1, Number(policy.rows[0]?.customerCancellationWindowMinutes ?? 10));
      const preparationWindowMinutes = Math.max(1, Number(policy.rows[0]?.customerPreparationCancellationWindowMinutes ?? 2));
      const placedAt = new Date(String(row.createdAt ?? ""));
      const preparationEvent = await client.query(
        `SELECT "createdAt" FROM "OrderStatusEvent"
         WHERE "orderId" = $1 AND "toStatus" = 'PREPARING'
         ORDER BY "createdAt" ASC LIMIT 1`,
        [row.id],
      );
      const preparationStartedAt = new Date(String(preparationEvent.rows[0]?.createdAt ?? ""));
      const deadline = current === "PREPARING"
        ? preparationStartedAt.getTime() + preparationWindowMinutes * 60_000
        : placedAt.getTime() + windowMinutes * 60_000;
      if (!Number.isFinite(deadline) || Date.now() >= deadline) {
        throw new ConflictException(
          current === "PREPARING"
            ? `Cancellation is available for ${preparationWindowMinutes} minutes after cooking starts.`
            : `Customer cancellation is available only for ${windowMinutes} minutes after placing the order.`,
        );
      }
      await client.query(
        `UPDATE "Order" SET "status" = 'CANCELLED', "updatedAt" = NOW() WHERE "id" = $1`,
        [row.id],
      );
      await client.query(
        `INSERT INTO "OrderStatusEvent" ("id", "orderId", "actorUserId", "eventType", "fromStatus", "toStatus")
         VALUES ($1,$2,$3,'ORDER_CANCELLED',$4,'CANCELLED')`,
        [randomUUID(), row.id, customerId, current],
      );
      await client.query("COMMIT");
      const order = await this.customerOrder(customerId, orderReference);
      return order ? { ...order, cancellation: { reason, cancelledAtLabel: "Just now" } } : null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async hydrate(where: string, params: unknown[]) {
    const result = await this.pool.query(
      `SELECT o.*, r."coverImageUrl", r."logoUrl",
              pickup."addressLine1" AS "pickupAddressLine1", pickup."locality" AS "pickupLocality",
              pickup."city" AS "pickupCity", pickup."latitude" AS "pickupLatitude",
              pickup."longitude" AS "pickupLongitude"
       FROM "Order" o JOIN "Restaurant" r ON r."id" = o."restaurantId"
       LEFT JOIN LATERAL (
         SELECT "addressLine1", "locality", "city", "latitude", "longitude"
         FROM "RestaurantLocation" WHERE "restaurantId" = r."id"
         ORDER BY "isPrimary" DESC, "createdAt" ASC LIMIT 1
       ) pickup ON true
       ${where}`,
      params,
    );
    const order = result.rows[0] as Row | undefined;
    if (!order) return null;
    const [itemsResult, addressResult, eventsResult] = await Promise.all([
      this.pool.query(`SELECT * FROM "OrderItem" WHERE "orderId" = $1 ORDER BY "createdAt", "id"`, [
        order.id,
      ]),
      this.pool.query(`SELECT * FROM "OrderAddressSnapshot" WHERE "orderId" = $1`, [order.id]),
      this.pool.query(
        `SELECT "eventType", "fromStatus", "toStatus", "createdAt" FROM "OrderStatusEvent" WHERE "orderId" = $1 ORDER BY "createdAt"`,
        [order.id],
      ),
    ]);
    const customizations = itemsResult.rows.length
      ? await this.pool.query(
          `SELECT * FROM "OrderItemCustomizationSnapshot" WHERE "orderItemId" = ANY($1::uuid[]) ORDER BY "createdAt", "id"`,
          [itemsResult.rows.map((item) => item.id)],
        )
      : { rows: [] };
    const configurationResult = await this.pool.query(
      `SELECT "customerCancellationWindowMinutes", "customerPreparationCancellationWindowMinutes"
       FROM "PlatformConfiguration" LIMIT 1`,
    );
    const cancellationWindowMinutes = Math.max(1, Number(configurationResult.rows[0]?.customerCancellationWindowMinutes ?? 10));
    const preparationWindowMinutes = Math.max(1, Number(configurationResult.rows[0]?.customerPreparationCancellationWindowMinutes ?? 2));
    const preparationEvent = (eventsResult.rows as Row[]).find((event) => event.toStatus === "PREPARING");
    const placedDeadline = new Date(new Date(String(order.createdAt)).getTime() + cancellationWindowMinutes * 60_000);
    const preparationDeadline = preparationEvent
      ? new Date(new Date(String(preparationEvent.createdAt)).getTime() + preparationWindowMinutes * 60_000)
      : null;
    const cancellationAvailableUntil = order.status === "PREPARING"
      ? preparationDeadline?.toISOString() ?? null
      : order.status === "PLACED" || order.status === "ACCEPTED"
        ? placedDeadline.toISOString()
        : null;
    const address = (addressResult.rows[0] ?? {}) as Row;
    const items = (itemsResult.rows as Row[]).map((item) => {
      const selected = (customizations.rows as Row[])
        .filter((customization) => customization.orderItemId === item.id)
        .map((customization) => ({
          groupId: String(customization.groupIdSnapshot),
          groupName: String(customization.groupNameSnapshot),
          optionId: String(customization.optionIdSnapshot),
          optionName: String(customization.optionNameSnapshot),
          priceDeltaMinor: Number(customization.priceDeltaMinor),
        }));
      return {
        id: String(item.id),
        menuItemId: item.menuItemId ? String(item.menuItemId) : "archived-menu-item",
        merchantId: String(order.restaurantSlugSnapshot),
        merchantName: String(order.restaurantNameSnapshot),
        merchantBusinessType: order.restaurantBusinessType,
        merchantEtaLabel: this.eta(order),
        merchantDeliveryFeeMinor: Number(order.deliveryFeeMinor),
        name: String(item.nameSnapshot),
        image: (item.imageUrlSnapshot as string | null) ?? "",
        imageAlt: String(item.nameSnapshot),
        foodType:
          item.dietaryTypeSnapshot === "NON_VEG" || item.dietaryTypeSnapshot === "EGG"
            ? "NON_VEG"
            : "VEG",
        basePriceMinor: Number(item.basePriceMinor),
        quantity: Number(item.quantity),
        selectedCustomizations: selected,
        customizationTotalMinor: Number(item.customizationTotalMinor),
        unitPriceMinor: Number(item.unitPriceMinor),
        lineTotalMinor: Number(item.lineTotalMinor),
      };
    });
    return {
      id: String(order.orderNumber),
      orderNumber: String(order.orderNumber),
      merchant: {
        id: String(order.restaurantSlugSnapshot),
        name: String(order.restaurantNameSnapshot),
        businessType: order.restaurantBusinessType,
        image: (order.coverImageUrl as string | null) ?? (order.logoUrl as string | null) ?? "",
        imageAlt: `${String(order.restaurantNameSnapshot)} restaurant`,
        area: (order.restaurantAreaSnapshot as string | null) ?? String(address.city ?? ""),
        pickupAddress: {
          addressLine1: order.pickupAddressLine1 ?? null,
          locality: order.pickupLocality ?? null,
          city: order.pickupCity ?? null,
          latitude: order.pickupLatitude == null ? null : Number(order.pickupLatitude),
          longitude: order.pickupLongitude == null ? null : Number(order.pickupLongitude),
        },
      },
      items,
      status: order.status,
      placedAt: new Date(String(order.createdAt)).toISOString(),
      placedAtLabel: new Date(String(order.createdAt)).toLocaleString("en-IN"),
      cancellationAvailableUntil,
      updatedAtLabel: new Date(String(order.updatedAt)).toLocaleString("en-IN"),
      estimatedDeliveryTime: this.eta(order),
      deliveryAddress: {
        id: String(address.sourceAddressId ?? address.id),
        label: address.label,
        recipientName: address.recipientName,
        phone: address.phone,
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 ?? "",
        city: address.city,
        state: address.state,
        postalCode: address.postalCode,
        latitude: address.latitude === null ? undefined : Number(address.latitude),
        longitude: address.longitude === null ? undefined : Number(address.longitude),
        deliveryInstructions: String(order.deliveryInstructions ?? ""),
        isDefault: false,
      },
      deliveryInstructions: String(order.deliveryInstructions ?? "No special instructions"),
      paymentMethod: order.paymentMethod,
      paymentState: normalizedPaymentLabel(
        order.paymentState as
          | "CREATED"
          | "PENDING"
          | "AUTHORIZED"
          | "CAPTURED"
          | "FAILED"
          | "CANCELLED"
          | "REFUNDED"
          | "NOT_REQUIRED",
      ),
      totals: {
        subtotalMinor: Number(order.subtotalMinor),
        discountMinor: Number(order.discountMinor),
        deliveryFeeMinor: Number(order.deliveryFeeMinor),
        platformFeeMinor: Number(order.platformFeeMinor),
        taxMinor: Number(order.taxMinor),
        finalTotalMinor: Number(order.totalMinor),
      },
      timeline: (eventsResult.rows as Row[]).map((event) => ({
        eventType: event.eventType,
        fromStatus: event.fromStatus,
        status: event.toStatus,
        timestamp: new Date(String(event.createdAt)).toISOString(),
      })),
    };
  }

  private async findByIdempotency(customerId: string, idempotencyKey: string) {
    const result = await this.pool.query(
      `SELECT "orderNumber" FROM "Order" WHERE "customerId" = $1 AND "idempotencyKey" = $2`,
      [customerId, idempotencyKey],
    );
    const orderNumber = result.rows[0]?.orderNumber as string | undefined;
    return orderNumber ? this.customerOrder(customerId, orderNumber) : null;
  }

  private async insertLine(client: PoolClient, orderId: string, line: ValidatedOrderLine) {
    const orderItemId = randomUUID();
    await client.query(
      `INSERT INTO "OrderItem" ("id", "orderId", "menuItemId", "nameSnapshot", "imageUrlSnapshot", "dietaryTypeSnapshot", "basePriceMinor", "customizationTotalMinor", "unitPriceMinor", "quantity", "lineTotalMinor")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
      [
        orderItemId,
        orderId,
        line.menuItemId,
        line.name,
        line.imageUrl,
        line.dietaryType,
        line.basePriceMinor,
        line.customizationTotalMinor,
        line.unitPriceMinor,
        line.quantity,
        line.lineTotalMinor,
      ],
    );
    for (const customization of line.customizations) {
      await client.query(
        `INSERT INTO "OrderItemCustomizationSnapshot" ("id", "orderItemId", "groupIdSnapshot", "groupNameSnapshot", "optionIdSnapshot", "optionNameSnapshot", "priceDeltaMinor")
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [
          randomUUID(),
          orderItemId,
          customization.groupId,
          customization.groupName,
          customization.optionId,
          customization.optionName,
          customization.priceDeltaMinor,
        ],
      );
    }
  }

  private async insertAddress(client: PoolClient, orderId: string, address: Row) {
    await client.query(
      `INSERT INTO "OrderAddressSnapshot" ("id", "orderId", "sourceAddressId", "label", "recipientName", "phone", "addressLine1", "addressLine2", "landmark", "locality", "city", "district", "state", "postalCode", "countryCode", "latitude", "longitude")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        randomUUID(),
        orderId,
        address.id,
        address.label,
        address.recipientName,
        address.phone,
        address.addressLine1,
        address.addressLine2,
        address.landmark,
        address.locality,
        address.city,
        address.district,
        address.state,
        address.postalCode,
        address.countryCode,
        address.latitude,
        address.longitude,
      ],
    );
  }

  private assertCoupon(
    couponCode: string | null | undefined,
    businessType: unknown,
    lines: ValidatedOrderLine[],
  ) {
    if (!couponCode) return;
    const code = couponCode.trim().toUpperCase();
    const subtotal = lines.reduce((total, line) => total + line.lineTotalMinor, 0);
    if (!["SAVE20", "HOTEL100", "FREEDELIVERY"].includes(code)) {
      throw new BadRequestException("The promo code is not valid.");
    }
    if (code === "SAVE20" && subtotal < 39900) {
      throw new BadRequestException("Add ₹399 of items to use SAVE20.");
    }
    if (code === "HOTEL100" && businessType !== "HOTEL") {
      throw new BadRequestException("HOTEL100 is available only for hotel kitchens.");
    }
  }

  private eta(order: Row) {
    return order.estimatedDeliveryMin && order.estimatedDeliveryMax
      ? `${Number(order.estimatedDeliveryMin)}–${Number(order.estimatedDeliveryMax)} min`
      : "30–45 min";
  }

  private peakDelay(value: unknown) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return 0;
    const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const day = days[new Date().getDay()] ?? "sunday";
    const entry = (value as Record<string, unknown>)[day];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return 0;
    const slots = (entry as Record<string, unknown>).peakSlots ?? (entry as Record<string, unknown>).slots;
    if (!Array.isArray(slots)) return 0;
    const now = `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;
    return slots.reduce((max, slot) => {
      if (!slot || typeof slot !== "object") return max;
      const current = slot as Record<string, unknown>;
      return typeof current.start === "string" && typeof current.end === "string" && now >= current.start && now <= current.end && Number.isInteger(current.deliveryDelayMinutes) ? Math.max(max, Number(current.deliveryDelayMinutes)) : max;
    }, 0);
  }

  private orderNumber() {
    const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    return `FD-${date}-${randomUUID().slice(0, 6).toUpperCase()}`;
  }

  private isUniqueViolation(error: unknown) {
    return Boolean(error && typeof error === "object" && "code" in error && error.code === "23505");
  }
}
