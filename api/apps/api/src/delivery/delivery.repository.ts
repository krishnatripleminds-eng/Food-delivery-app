import { randomUUID } from "node:crypto";
import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool, type PoolClient } from "pg";
import type { Environment } from "../config/environment";
import { assertDeliveryTransition } from "./delivery.domain";
import type { DeliveryAction, DeliveryAssignmentStatus } from "./delivery.types";

type Row = Record<string, unknown>;

@Injectable()
export class DeliveryRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async partnerProfile(deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT "approvalStatus", "isOnline", "lastSeenAt", "phone", "city", "vehicleType", "vehicleNumber"
       FROM "DeliveryPartnerApplication" WHERE "userId" = $1`,
      [deliveryPartnerId],
    );
    const row = result.rows[0] as Row | undefined;
    if (!row) return { approvalStatus: "MISSING", isOnline: false, lastSeenAt: null };
    const lastSeenAt = row.lastSeenAt ? new Date(String(row.lastSeenAt)) : null;
    return {
      approvalStatus: String(row.approvalStatus),
      isOnline:
        Boolean(row.isOnline) && !!lastSeenAt && lastSeenAt.getTime() > Date.now() - 120_000,
      lastSeenAt: lastSeenAt?.toISOString() ?? null,
      phone: String(row.phone),
      city: String(row.city),
      vehicleType: String(row.vehicleType),
      vehicleNumber: String(row.vehicleNumber),
    };
  }

  async available(deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT a."id" FROM "DeliveryAssignment" a
       JOIN "DeliveryPartnerApplication" presence ON presence."userId" = $1
         AND presence."isOnline" = TRUE
         AND presence."lastSeenAt" > NOW() - INTERVAL '2 minutes'
       WHERE a."status" = 'AVAILABLE'
         AND NOT EXISTS (
           SELECT 1 FROM "DeliveryAssignmentRejection" rejection
           WHERE rejection."assignmentId" = a."id" AND rejection."deliveryPartnerId" = $1
         )
       ORDER BY a."createdAt" ASC`,
      [deliveryPartnerId],
    );
    return Promise.all(result.rows.map((row) => this.hydrate(String(row.id), deliveryPartnerId)));
  }

  async setAvailability(deliveryPartnerId: string, isOnline: boolean) {
    const result = await this.pool.query(
      `UPDATE "DeliveryPartnerApplication" SET "isOnline" = $2,
         "lastSeenAt" = CASE WHEN $2 THEN NOW() ELSE "lastSeenAt" END,
         "updatedAt" = NOW()
       WHERE "userId" = $1 AND "approvalStatus" = 'APPROVED'
       RETURNING "isOnline", "lastSeenAt", "vehicleType", "vehicleNumber", "city", "phone", "fullName"`,
      [deliveryPartnerId, isOnline],
    );
    const row = result.rows[0] as Row | undefined;
    if (!row)
      throw new ConflictException("An approved delivery-partner profile is required to go online.");
    return {
      isOnline: Boolean(row.isOnline),
      lastSeenAt: row.lastSeenAt ? new Date(String(row.lastSeenAt)).toISOString() : null,
      vehicleType: String(row.vehicleType),
      vehicleNumber: String(row.vehicleNumber),
      city: String(row.city),
      phone: String(row.phone),
      fullName: String(row.fullName),
    };
  }

  async active(deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT "id" FROM "DeliveryAssignment"
       WHERE "deliveryPartnerId" = $1 AND "status" IN ('ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')
       ORDER BY "acceptedAt" DESC LIMIT 1`,
      [deliveryPartnerId],
    );
    const assignmentId = result.rows[0]?.id as string | undefined;
    return assignmentId ? this.hydrate(assignmentId, deliveryPartnerId) : null;
  }

  async history(deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT "id" FROM "DeliveryAssignment"
       WHERE "deliveryPartnerId" = $1 AND "status" = 'DELIVERED'
       ORDER BY "deliveredAt" DESC`,
      [deliveryPartnerId],
    );
    return Promise.all(result.rows.map((row) => this.hydrate(String(row.id), deliveryPartnerId)));
  }

  async notifications(deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT "id", "eventType", "createdAt", "orderNumber", "restaurantName"
       FROM (
         SELECT e."id", e."eventType", e."createdAt", o."orderNumber",
                o."restaurantNameSnapshot" AS "restaurantName"
         FROM "DeliveryAssignmentEvent" e
         JOIN "DeliveryAssignment" a ON a."id" = e."assignmentId"
         JOIN "Order" o ON o."id" = a."orderId"
         WHERE a."deliveryPartnerId" = $1
           AND e."eventType" IN ('DELIVERY_ASSIGNED', 'DELIVERY_PICKED_UP')
         UNION ALL
         SELECT e."id", e."eventType", e."createdAt", o."orderNumber",
                o."restaurantNameSnapshot" AS "restaurantName"
         FROM "OrderStatusEvent" e
         JOIN "DeliveryAssignment" a ON a."orderId" = e."orderId"
         JOIN "Order" o ON o."id" = e."orderId"
         WHERE a."deliveryPartnerId" = $1 AND e."eventType" = 'ORDER_CANCELLED'
       ) notices
       ORDER BY "createdAt" DESC
       LIMIT 30`,
      [deliveryPartnerId],
    );
    return result.rows.map((row) => ({
      id: String(row.id),
      type:
        String(row.eventType) === "ORDER_CANCELLED"
          ? "ORDER_CANCELLED"
          : String(row.eventType) === "DELIVERY_PICKED_UP"
            ? "DELIVERY_PICKED_UP"
            : "DELIVERY_ASSIGNED",
      orderNumber: String(row.orderNumber),
      restaurantName: String(row.restaurantName),
      createdAt: new Date(String(row.createdAt)).toISOString(),
    }));
  }

  async detail(deliveryPartnerId: string, assignmentId: string) {
    const result = await this.pool.query(
      `SELECT a."id" FROM "DeliveryAssignment" a
       WHERE (a."id"::text = $2 OR a."orderId"::text = $2)
         AND (
           a."deliveryPartnerId" = $1 OR
           (a."status" = 'AVAILABLE' AND a."deliveryPartnerId" IS NULL AND NOT EXISTS (
             SELECT 1 FROM "DeliveryAssignmentRejection" rejection
             WHERE rejection."assignmentId" = a."id" AND rejection."deliveryPartnerId" = $1
           ))
         )`,
      [deliveryPartnerId, assignmentId],
    );
    const id = result.rows[0]?.id as string | undefined;
    return id ? this.hydrate(id, deliveryPartnerId) : null;
  }

  async act(
    deliveryPartnerId: string,
    assignmentId: string,
    action: DeliveryAction,
    idempotencyKey: string,
  ) {
    const repeated = await this.repeated(deliveryPartnerId, idempotencyKey);
    if (repeated) {
      if (repeated.eventType === "DELIVERY_REQUEST_REJECTED") return null;
      return this.hydrate(repeated.assignmentId, deliveryPartnerId);
    }
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT a.*, o."status" AS "orderStatus" FROM "DeliveryAssignment" a
         JOIN "Order" o ON o."id" = a."orderId"
         WHERE a."id"::text = $1 OR a."orderId"::text = $1
         FOR UPDATE OF a, o`,
        [assignmentId],
      );
      const assignment = result.rows[0] as Row | undefined;
      if (!assignment) throw new NotFoundException("Delivery assignment not found.");
      if (action === "accept") {
        await this.accept(client, deliveryPartnerId, assignment, idempotencyKey);
      } else if (action === "reject") {
        await this.reject(client, deliveryPartnerId, assignment, idempotencyKey);
      } else {
        await this.transition(client, deliveryPartnerId, assignment, action, idempotencyKey);
      }
      await client.query("COMMIT");
      if (action === "reject") return null;
      return await this.hydrate(String(assignment.id), deliveryPartnerId);
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") {
        throw new ConflictException("This Delivery Partner already has an active delivery.");
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private async accept(
    client: PoolClient,
    deliveryPartnerId: string,
    assignment: Row,
    idempotencyKey: string,
  ) {
    const presence = await client.query(
      `SELECT 1 FROM "DeliveryPartnerApplication"
       WHERE "userId" = $1 AND "approvalStatus" = 'APPROVED' AND "isOnline" = TRUE
         AND "lastSeenAt" > NOW() - INTERVAL '2 minutes'`,
      [deliveryPartnerId],
    );
    if (!presence.rowCount) throw new ConflictException("Go online to accept a delivery request.");
    if (assignment.status !== "AVAILABLE" || assignment.deliveryPartnerId) {
      if (assignment.deliveryPartnerId === deliveryPartnerId) return;
      throw new ConflictException("This delivery request is no longer available.");
    }
    const rejected = await client.query(
      `SELECT 1 FROM "DeliveryAssignmentRejection" WHERE "assignmentId" = $1 AND "deliveryPartnerId" = $2`,
      [assignment.id, deliveryPartnerId],
    );
    if (rejected.rowCount) throw new NotFoundException("Delivery assignment not found.");
    await client.query(
      `UPDATE "DeliveryAssignment" SET "deliveryPartnerId" = $1, "status" = 'ASSIGNED', "acceptedAt" = NOW(), "updatedAt" = NOW() WHERE "id" = $2`,
      [deliveryPartnerId, assignment.id],
    );
    await client.query(
      `UPDATE "Order" SET "status" = 'ASSIGNED', "updatedAt" = NOW() WHERE "id" = $1`,
      [assignment.orderId],
    );
    await this.events(client, assignment, deliveryPartnerId, idempotencyKey, "ASSIGNED");
  }

  private async reject(
    client: PoolClient,
    deliveryPartnerId: string,
    assignment: Row,
    idempotencyKey: string,
  ) {
    if (assignment.status !== "AVAILABLE" || assignment.deliveryPartnerId) {
      throw new ConflictException("Only an available request can be rejected.");
    }
    await client.query(
      `INSERT INTO "DeliveryAssignmentRejection" ("id", "assignmentId", "deliveryPartnerId")
       VALUES ($1,$2,$3) ON CONFLICT ("assignmentId", "deliveryPartnerId") DO NOTHING`,
      [randomUUID(), assignment.id, deliveryPartnerId],
    );
    await client.query(
      `INSERT INTO "DeliveryAssignmentEvent" ("id", "assignmentId", "actorUserId", "idempotencyKey", "eventType", "fromStatus", "toStatus")
       VALUES ($1,$2,$3,$4,'DELIVERY_REQUEST_REJECTED','AVAILABLE','AVAILABLE')`,
      [randomUUID(), assignment.id, deliveryPartnerId, idempotencyKey],
    );
  }

  private async transition(
    client: PoolClient,
    deliveryPartnerId: string,
    assignment: Row,
    action: Exclude<DeliveryAction, "accept" | "reject">,
    idempotencyKey: string,
  ) {
    if (assignment.deliveryPartnerId !== deliveryPartnerId) {
      throw new NotFoundException("Delivery assignment not found.");
    }
    const current = assignment.status as DeliveryAssignmentStatus;
    const next = assertDeliveryTransition(current, action);
    const timestampColumn =
      next.to === "PICKED_UP"
        ? '"pickedUpAt"'
        : next.to === "OUT_FOR_DELIVERY"
          ? '"outForDeliveryAt"'
          : '"deliveredAt"';
    await client.query(
      `UPDATE "DeliveryAssignment" SET "status" = $1, ${timestampColumn} = NOW(), "updatedAt" = NOW() WHERE "id" = $2`,
      [next.to, assignment.id],
    );
    await client.query(`UPDATE "Order" SET "status" = $1, "updatedAt" = NOW() WHERE "id" = $2`, [
      next.orderStatus,
      assignment.orderId,
    ]);
    await this.events(client, assignment, deliveryPartnerId, idempotencyKey, next.to);
  }

  private async events(
    client: PoolClient,
    assignment: Row,
    actorUserId: string,
    idempotencyKey: string,
    status: DeliveryAssignmentStatus,
  ) {
    await client.query(
      `INSERT INTO "DeliveryAssignmentEvent" ("id", "assignmentId", "actorUserId", "idempotencyKey", "eventType", "fromStatus", "toStatus")
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [
        randomUUID(),
        assignment.id,
        actorUserId,
        idempotencyKey,
        `DELIVERY_${status}`,
        assignment.status,
        status,
      ],
    );
    await client.query(
      `INSERT INTO "OrderStatusEvent" ("id", "orderId", "actorUserId", "eventType", "fromStatus", "toStatus")
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        randomUUID(),
        assignment.orderId,
        actorUserId,
        `ORDER_${status}`,
        assignment.orderStatus,
        status,
      ],
    );
  }

  private async repeated(deliveryPartnerId: string, idempotencyKey: string) {
    const result = await this.pool.query(
      `SELECT "assignmentId", "eventType" FROM "DeliveryAssignmentEvent" WHERE "actorUserId" = $1 AND "idempotencyKey" = $2`,
      [deliveryPartnerId, idempotencyKey],
    );
    const event = result.rows[0] as { assignmentId: string; eventType: string } | undefined;
    return event ?? null;
  }

  private async hydrate(assignmentId: string, deliveryPartnerId: string) {
    const result = await this.pool.query(
      `SELECT a.*, o."orderNumber", o."createdAt" AS "orderPlacedAt", o."status" AS "orderStatus", o."totalMinor" AS "paidAmountMinor", o."restaurantNameSnapshot",
              o."restaurantAreaSnapshot", o."deliveryInstructions", o."estimatedDeliveryMin",
              o."estimatedDeliveryMax", r."publicPhone" AS "restaurantPhone",
              rl."addressLine1" AS "pickupAddressLine1", rl."locality" AS "pickupLocality",
              rl."city" AS "pickupCity", rl."latitude" AS "pickupLatitude", rl."longitude" AS "pickupLongitude",
              address."latitude" AS "dropoffLatitude", address."longitude" AS "dropoffLongitude",
              address."recipientName", address."phone" AS "customerPhone",
              address."addressLine1", address."addressLine2", address."locality", address."city",
              address."state", address."postalCode"
       FROM "DeliveryAssignment" a
       JOIN "Order" o ON o."id" = a."orderId"
       JOIN "Restaurant" r ON r."id" = o."restaurantId"
       JOIN "OrderAddressSnapshot" address ON address."orderId" = o."id"
       LEFT JOIN LATERAL (
         SELECT * FROM "RestaurantLocation" WHERE "restaurantId" = r."id"
         ORDER BY "isPrimary" DESC, "createdAt" ASC LIMIT 1
       ) rl ON true
       WHERE a."id" = $1`,
      [assignmentId],
    );
    const row = result.rows[0] as Row | undefined;
    if (!row) return null;
    const owned = row.deliveryPartnerId === deliveryPartnerId;
    const items = owned
      ? await this.pool.query(
          `SELECT "nameSnapshot", "quantity" FROM "OrderItem" WHERE "orderId" = $1 ORDER BY "createdAt", "id"`,
          [row.orderId],
        )
      : { rows: [] };
    return {
      id: String(row.id),
      orderNumber: String(row.orderNumber),
      status: row.status,
      orderStatus: row.orderStatus,
      restaurant: {
        name: String(row.restaurantNameSnapshot),
        area: (row.restaurantAreaSnapshot as string | null) ?? "Pickup location",
        pickupAddressLine1: owned ? row.pickupAddressLine1 : undefined,
        locality: row.pickupLocality,
        city: row.pickupCity,
        latitude: row.pickupLatitude == null ? null : Number(row.pickupLatitude),
        longitude: row.pickupLongitude == null ? null : Number(row.pickupLongitude),
        phone: owned ? row.restaurantPhone : undefined,
      },
      dropoff: {
        locality: row.locality,
        city: row.city,
        latitude: owned && row.dropoffLatitude != null ? Number(row.dropoffLatitude) : null,
        longitude: owned && row.dropoffLongitude != null ? Number(row.dropoffLongitude) : null,
        ...(owned
          ? {
              recipientName: row.recipientName,
              phone: row.customerPhone,
              addressLine1: row.addressLine1,
              addressLine2: row.addressLine2,
              state: row.state,
              postalCode: row.postalCode,
              instructions: row.deliveryInstructions,
            }
          : {}),
      },
      items: items.rows.map((item) => ({
        name: String(item.nameSnapshot),
        quantity: Number(item.quantity),
      })),
      paidAmountMinor: row.paidAmountMinor == null ? null : Number(row.paidAmountMinor),
      estimatedDeliveryMinutes:
        row.estimatedDeliveryMin && row.estimatedDeliveryMax
          ? { min: Number(row.estimatedDeliveryMin), max: Number(row.estimatedDeliveryMax) }
          : null,
      createdAt: new Date(String(row.createdAt)).toISOString(),
      orderPlacedAt: new Date(String(row.orderPlacedAt)).toISOString(),
      updatedAt: new Date(String(row.updatedAt)).toISOString(),
      acceptedAt: row.acceptedAt ? new Date(String(row.acceptedAt)).toISOString() : null,
      pickedUpAt: row.pickedUpAt ? new Date(String(row.pickedUpAt)).toISOString() : null,
      outForDeliveryAt: row.outForDeliveryAt ? new Date(String(row.outForDeliveryAt)).toISOString() : null,
      deliveredAt: row.deliveredAt ? new Date(String(row.deliveredAt)).toISOString() : null,
    };
  }
}
