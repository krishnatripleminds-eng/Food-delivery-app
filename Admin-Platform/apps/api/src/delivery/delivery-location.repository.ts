import { randomUUID } from "node:crypto";
import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool } from "pg";
import type { Environment } from "../config/environment";
import type { DeliveryAssignmentStatus } from "./delivery.types";
import {
  assertLocationUpdateEligible,
  DELIVERY_LOCATION_MIN_UPDATE_MS,
  type DeliveryLocationInput,
  locationFreshness,
} from "./delivery-location.domain";

type Row = Record<string, unknown>;

export interface DeliveryLocationDto {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  heading?: number | null;
  speed?: number | null;
  recordedAt: string | null;
  freshness: "LIVE" | "STALE" | "UNAVAILABLE";
}

export interface NearbyDeliveryPartnerDto {
  deliveryPartnerId: string;
  displayName: string | null;
  vehicleNumber: string | null;
  distanceKm: number | null;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  freshness: "LIVE" | "STALE" | "UNAVAILABLE";
  eligible: boolean;
  activeAssignment: { id: string; orderNumber: string; status: string } | null;
}

export interface MerchantDeliveryTrackingDto {
  orderNumber: string;
  orderStatus: string;
  assignment: {
    id: string;
    status: string;
    deliveryPartnerId: string | null;
    displayName: string | null;
  } | null;
  location: DeliveryLocationDto;
}

export interface AdminDeliveryPartnerDto {
  deliveryPartnerId: string;
  displayName: string | null;
  accountStatus: string;
  approvalStatus: string;
  isOnline: boolean;
  eligible: boolean;
  location: DeliveryLocationDto;
  activeAssignment: {
    id: string;
    orderNumber: string;
    status: string;
  } | null;
}

export interface AdminDeliveryFinanceDto {
  date: string;
  currency: "INR";
  sourceNotes: string[];
  summary: {
    partners: number;
    completedRides: number;
    paidMinor: number;
    codDeliveredMinor: number;
    cashReceivedMinor: number | null;
    earningsMinor: number | null;
  };
  partnersFinance: Array<{
    deliveryPartnerId: string;
    displayName: string | null;
    accountStatus: string;
    completedRides: number;
    paidMinor: number;
    codDeliveredMinor: number;
    cashReceivedMinor: number | null;
    earningsMinor: number | null;
  }>;
}

@Injectable()
export class DeliveryLocationRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async update(
    deliveryPartnerId: string,
    assignmentReference: string,
    input: DeliveryLocationInput,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const assignmentResult = await client.query(
        `SELECT "id", "status", "deliveryPartnerId" FROM "DeliveryAssignment"
         WHERE "id"::text = $1 OR "orderId"::text = $1 FOR UPDATE`,
        [assignmentReference],
      );
      const assignment = assignmentResult.rows[0] as Row | undefined;
      if (!assignment || assignment.deliveryPartnerId !== deliveryPartnerId) {
        throw new NotFoundException("Delivery assignment not found.");
      }
      assertLocationUpdateEligible(assignment.status as DeliveryAssignmentStatus);

      const currentResult = await client.query(
        `SELECT * FROM "DeliveryLocation" WHERE "assignmentId" = $1 FOR UPDATE`,
        [assignment.id],
      );
      const current = currentResult.rows[0] as Row | undefined;
      if (current?.requestId === input.requestId) {
        await client.query("COMMIT");
        return this.toDto({ ...current, assignmentStatus: assignment.status });
      }
      if (current) {
        const currentRecordedAt = new Date(String(current.recordedAt));
        if (input.recordedAt.getTime() <= currentRecordedAt.getTime()) {
          throw new ConflictException("Location update is older than the current position.");
        }
        const receivedAt = new Date(String(current.receivedAt));
        const deviceInterval = input.recordedAt.getTime() - currentRecordedAt.getTime();
        const serverInterval = Date.now() - receivedAt.getTime();
        if (
          deviceInterval < DELIVERY_LOCATION_MIN_UPDATE_MS ||
          serverInterval < DELIVERY_LOCATION_MIN_UPDATE_MS
        ) {
          throw new HttpException(
            "Location updates are limited to one every 10 seconds.",
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }
      }

      const saved = await client.query(
        `INSERT INTO "DeliveryLocation" (
           "id", "assignmentId", "latitude", "longitude", "accuracy", "heading", "speed",
           "recordedAt", "receivedAt", "requestId", "updatedAt"
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,NOW())
         ON CONFLICT ("assignmentId") DO UPDATE SET
           "latitude" = EXCLUDED."latitude", "longitude" = EXCLUDED."longitude",
           "accuracy" = EXCLUDED."accuracy", "heading" = EXCLUDED."heading",
           "speed" = EXCLUDED."speed", "recordedAt" = EXCLUDED."recordedAt",
           "receivedAt" = NOW(), "requestId" = EXCLUDED."requestId", "updatedAt" = NOW()
         RETURNING *`,
        [
          randomUUID(),
          assignment.id,
          input.latitude,
          input.longitude,
          input.accuracy,
          input.heading,
          input.speed,
          input.recordedAt,
          input.requestId,
        ],
      );
      await client.query("COMMIT");
      return this.toDto({ ...saved.rows[0], assignmentStatus: assignment.status });
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") {
        throw new ConflictException("This location request was already used.");
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async updatePresence(deliveryPartnerId: string, input: DeliveryLocationInput) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const partnerResult = await client.query(
        `SELECT d."isOnline", d."approvalStatus", u."status"
         FROM "DeliveryPartnerApplication" d JOIN "User" u ON u."id" = d."userId"
         WHERE d."userId" = $1 FOR UPDATE OF d`,
        [deliveryPartnerId],
      );
      const partner = partnerResult.rows[0] as Row | undefined;
      if (!partner || partner.status !== "ACTIVE" || partner.approvalStatus !== "APPROVED") {
        throw new ConflictException("Only an active, approved delivery partner can share location.");
      }
      if (!partner.isOnline) throw new ConflictException("Go online before sharing location.");

      const duplicate = await client.query(
        `SELECT "userId","latitude","longitude","accuracy","heading","speed","recordedAt","receivedAt","requestId"
         FROM "DeliveryPartnerPresence" WHERE "requestId" = $1`, [input.requestId],
      );
      if (duplicate.rows[0] && String(duplicate.rows[0].userId) !== deliveryPartnerId) {
        throw new ConflictException("This location request was already used.");
      }
      if (duplicate.rows[0]) {
        await client.query("COMMIT");
        return this.toDto(duplicate.rows[0] as Row);
      }

      const currentResult = await client.query(`SELECT "recordedAt","receivedAt" FROM "DeliveryPartnerPresence" WHERE "userId"=$1 FOR UPDATE`, [deliveryPartnerId]);
      const current = currentResult.rows[0] as Row | undefined;
      if (current) {
        const deviceInterval = input.recordedAt.getTime() - new Date(String(current.recordedAt)).getTime();
        const serverInterval = Date.now() - new Date(String(current.receivedAt)).getTime();
        if (deviceInterval <= 0) throw new ConflictException("This location update is older than the latest saved position.");
        if (deviceInterval < DELIVERY_LOCATION_MIN_UPDATE_MS || serverInterval < DELIVERY_LOCATION_MIN_UPDATE_MS) {
          throw new HttpException("Location updates are limited to one every 10 seconds.", HttpStatus.TOO_MANY_REQUESTS);
        }
      }

      const result = await client.query(
        `INSERT INTO "DeliveryPartnerPresence"
          ("id","userId","latitude","longitude","accuracy","heading","speed","recordedAt","receivedAt","requestId","updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW(),$9,NOW())
         ON CONFLICT ("userId") DO UPDATE SET
          "latitude"=EXCLUDED."latitude", "longitude"=EXCLUDED."longitude",
          "accuracy"=EXCLUDED."accuracy", "heading"=EXCLUDED."heading", "speed"=EXCLUDED."speed",
          "recordedAt"=EXCLUDED."recordedAt", "receivedAt"=NOW(),
          "requestId"=EXCLUDED."requestId", "updatedAt"=NOW()
         WHERE "DeliveryPartnerPresence"."recordedAt" < EXCLUDED."recordedAt"
         RETURNING "latitude","longitude","accuracy","heading","speed","recordedAt","receivedAt","requestId"`,
        [randomUUID(), deliveryPartnerId, input.latitude, input.longitude, input.accuracy, input.heading, input.speed, input.recordedAt, input.requestId],
      );
      if (!result.rowCount) throw new ConflictException("This location update is older than the latest saved position.");
      await client.query("COMMIT");
      return this.toDto(result.rows[0] as Row);
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") {
        throw new ConflictException("This location request was already used.");
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async forDeliveryPartner(deliveryPartnerId: string, assignmentReference: string) {
    const result = await this.pool.query(
      `SELECT a."status" AS "assignmentStatus", l.*
       FROM "DeliveryAssignment" a
       LEFT JOIN "DeliveryLocation" l ON l."assignmentId" = a."id"
       WHERE a."deliveryPartnerId" = $1
         AND (a."id"::text = $2 OR a."orderId"::text = $2)`,
      [deliveryPartnerId, assignmentReference],
    );
    return result.rows[0] ? this.toDto(result.rows[0] as Row) : null;
  }

  async forCustomer(customerId: string, orderReference: string) {
    const result = await this.pool.query(
      `SELECT a."status" AS "assignmentStatus", l.*
       FROM "Order" o
       LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
       LEFT JOIN "DeliveryLocation" l ON l."assignmentId" = a."id"
       WHERE o."customerId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)`,
      [customerId, orderReference],
    );
    return result.rows[0] ? this.toDto(result.rows[0] as Row) : null;
  }

  async forRestaurantPartner(partnerUserId: string, orderReference: string) {
    const result = await this.pool.query(
      `SELECT a."status" AS "assignmentStatus", l.*
       FROM "Order" o
       JOIN "Restaurant" r ON r."id" = o."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId"
       LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
       LEFT JOIN "DeliveryLocation" l ON l."assignmentId" = a."id"
       WHERE m."userId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)`,
      [partnerUserId, orderReference],
    );
    return result.rows[0] ? this.toDto(result.rows[0] as Row) : null;
  }

  async nearbyForRestaurant(
    partnerUserId: string,
    restaurantId: string,
    limit = 25,
    orderReference?: string,
  ) {
    const boundedLimit = Math.min(Math.max(Math.trunc(limit), 1), 100);
    const result = await this.pool.query(
      `WITH restaurant_point AS (
         SELECT COALESCE(da."latitude", rl."latitude")::double precision AS latitude,
                COALESCE(da."longitude", rl."longitude")::double precision AS longitude
         FROM "Restaurant" r
         JOIN "Merchant" m ON m."id" = r."merchantId" AND m."userId" = $1
         LEFT JOIN "Order" destination_order
           ON destination_order."restaurantId" = r."id"
          AND ($3::text IS NOT NULL AND (destination_order."orderNumber" = $3 OR destination_order."id"::text = $3))
         LEFT JOIN "OrderAddressSnapshot" da ON da."orderId" = destination_order."id"
         JOIN LATERAL (
           SELECT "latitude", "longitude" FROM "RestaurantLocation"
           WHERE "restaurantId" = r."id" AND "isPrimary" = true
             AND "latitude" IS NOT NULL AND "longitude" IS NOT NULL
           ORDER BY "createdAt" ASC LIMIT 1
         ) rl ON true
         WHERE r."id" = $2
       ), courier_location AS (
         SELECT u."id", u."displayName", dpa."vehicleNumber", dpa."isOnline", dpa."lastSeenAt" AS "presenceSeenAt", l."latitude"::double precision AS latitude,
                l."longitude"::double precision AS longitude, l."recordedAt",
                a."id" AS "activeAssignmentId", a."status" AS "activeAssignmentStatus",
                o."orderNumber" AS "activeOrderNumber"
         FROM "User" u
         LEFT JOIN "DeliveryPartnerApplication" dpa ON dpa."userId" = u."id"
         LEFT JOIN LATERAL (
           SELECT a.* FROM "DeliveryAssignment" a
           WHERE a."deliveryPartnerId" = u."id"
             AND a."status" IN ('ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')
           ORDER BY a."updatedAt" DESC LIMIT 1
         ) a ON true
         LEFT JOIN LATERAL (
           SELECT l.* FROM "DeliveryLocation" l
           JOIN "DeliveryAssignment" da ON da."id" = l."assignmentId"
           WHERE da."deliveryPartnerId" = u."id"
             AND (a."id" IS NULL OR l."assignmentId" = a."id")
           ORDER BY l."recordedAt" DESC LIMIT 1
         ) l ON true
         LEFT JOIN "Order" o ON o."id" = a."orderId"
         WHERE u."role" = 'DELIVERY_PARTNER' AND u."status" = 'ACTIVE'
       )
       SELECT c.*, CASE WHEN c.latitude IS NOT NULL AND c.longitude IS NOT NULL
         THEN 6371 * 2 * asin(sqrt(
           power(sin(radians((c.latitude - p.latitude) / 2)), 2) +
           cos(radians(p.latitude)) * cos(radians(c.latitude)) *
           power(sin(radians((c.longitude - p.longitude) / 2)), 2)
         ))
         ELSE NULL
       END AS "distanceKm"
       FROM courier_location c CROSS JOIN restaurant_point p
       ORDER BY "distanceKm" ASC NULLS LAST, c."displayName" ASC NULLS LAST LIMIT $4`,
      [partnerUserId, restaurantId, orderReference ?? null, boundedLimit],
    );
    return result.rows.map((row) => {
      const distanceKm = row.distanceKm === null ? null : Number(row.distanceKm);
      const recordedAt = row.recordedAt ? new Date(String(row.recordedAt)) : null;
      const hasLocation =
        row.latitude !== null &&
        row.longitude !== null &&
        Number.isFinite(Number(row.latitude)) &&
        Number.isFinite(Number(row.longitude));
      const freshness = recordedAt ? locationFreshness(recordedAt) : "UNAVAILABLE";
      const activeAssignment = row.activeAssignmentId
        ? {
            id: String(row.activeAssignmentId),
            orderNumber: String(row.activeOrderNumber),
            status: String(row.activeAssignmentStatus),
          }
        : null;
      return {
        deliveryPartnerId: String(row.id),
        displayName: row.displayName ? String(row.displayName) : null,
        vehicleNumber: row.vehicleNumber ? String(row.vehicleNumber) : null,
        distanceKm:
          distanceKm !== null && Number.isFinite(distanceKm)
            ? Math.round(distanceKm * 100) / 100
            : null,
        latitude: hasLocation ? Number(row.latitude) : null,
        longitude: hasLocation ? Number(row.longitude) : null,
        recordedAt: recordedAt?.toISOString() ?? null,
        freshness,
        eligible:
          freshness === "LIVE" &&
          !activeAssignment &&
          Boolean(row.isOnline) &&
          !!row.presenceSeenAt &&
          new Date(String(row.presenceSeenAt)).getTime() > Date.now() - 120_000,
        activeAssignment,
      } satisfies NearbyDeliveryPartnerDto;
    });
  }

  async merchantTracking(partnerUserId: string, orderReference: string) {
    const result = await this.pool.query(
      `SELECT o."orderNumber", o."status" AS "orderStatus", a."id" AS "assignmentId",
              a."status" AS "assignmentStatus", a."deliveryPartnerId",
              u."displayName", l."latitude", l."longitude", l."accuracy", l."heading",
              l."speed", l."recordedAt", l."receivedAt", l."requestId"
       FROM "Order" o
       JOIN "Restaurant" r ON r."id" = o."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId" AND m."userId" = $1
       LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
       LEFT JOIN "User" u ON u."id" = a."deliveryPartnerId"
       LEFT JOIN "DeliveryLocation" l ON l."assignmentId" = a."id"
       WHERE o."orderNumber" = $2 OR o."id"::text = $2`,
      [partnerUserId, orderReference],
    );
    const row = result.rows[0] as Row | undefined;
    if (!row) return null;
    return {
      orderNumber: String(row.orderNumber),
      orderStatus: String(row.orderStatus),
      assignment: row.assignmentId
        ? {
            id: String(row.assignmentId),
            status: String(row.assignmentStatus),
            deliveryPartnerId: row.deliveryPartnerId ? String(row.deliveryPartnerId) : null,
            displayName: row.displayName ? String(row.displayName) : null,
          }
        : null,
      location: this.toDto(row),
    } satisfies MerchantDeliveryTrackingDto;
  }

  async adminPartners(page = 1, pageSize = 25) {
    const safePage = Math.max(Math.trunc(page), 1);
    const safePageSize = Math.min(Math.max(Math.trunc(pageSize), 1), 100);
    const offset = (safePage - 1) * safePageSize;
    const [rows, count] = await Promise.all([
      this.pool.query(
        `SELECT u."id", u."displayName", u."status", d."approvalStatus", d."isOnline", d."lastSeenAt",
                COALESCE(l."latitude", p."latitude") AS "latitude",
                COALESCE(l."longitude", p."longitude") AS "longitude",
                COALESCE(l."accuracy", p."accuracy") AS "accuracy",
                COALESCE(l."heading", p."heading") AS "heading",
                COALESCE(l."speed", p."speed") AS "speed",
                COALESCE(l."recordedAt", p."recordedAt") AS "recordedAt",
                COALESCE(l."receivedAt", p."receivedAt") AS "receivedAt",
                COALESCE(l."requestId", p."requestId") AS "requestId",
                a."id" AS "assignmentId", a."status" AS "assignmentStatus", a."orderNumber"
         FROM "User" u
         LEFT JOIN "DeliveryPartnerApplication" d ON d."userId" = u."id"
         LEFT JOIN LATERAL (
           SELECT a.*, o."orderNumber" FROM "DeliveryAssignment" a
           JOIN "Order" o ON o."id" = a."orderId"
           WHERE a."deliveryPartnerId" = u."id"
             AND a."status" IN ('ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')
           ORDER BY a."updatedAt" DESC LIMIT 1
         ) a ON true
         LEFT JOIN LATERAL (
           SELECT l.* FROM "DeliveryLocation" l
           JOIN "DeliveryAssignment" da ON da."id" = l."assignmentId"
           WHERE da."deliveryPartnerId" = u."id"
             AND (a."id" IS NULL OR l."assignmentId" = a."id")
           ORDER BY l."recordedAt" DESC LIMIT 1
         ) l ON true
         LEFT JOIN "DeliveryPartnerPresence" p ON p."userId" = u."id" AND d."isOnline" = true
         WHERE u."role" = 'DELIVERY_PARTNER'
         ORDER BY u."createdAt" DESC LIMIT $1 OFFSET $2`,
        [safePageSize, offset],
      ),
      this.pool.query(
        `SELECT count(*)::int AS count FROM "User" WHERE "role" = 'DELIVERY_PARTNER'`,
      ),
    ]);
    return {
      page: safePage,
      pageSize: safePageSize,
      total: Number(count.rows[0]?.count ?? 0),
      records: rows.rows.map(
        (row) =>
          (() => {
          const location = this.toDto(row);
          const isOnline = Boolean(row.isOnline) && !!row.lastSeenAt && new Date(String(row.lastSeenAt)).getTime() > Date.now() - 120_000;
          const eligible = row.status === "ACTIVE" && row.approvalStatus === "APPROVED" && isOnline && !row.assignmentId;
          return ({
            deliveryPartnerId: String(row.id),
            displayName: row.displayName ? String(row.displayName) : null,
            accountStatus: String(row.status),
            approvalStatus: row.approvalStatus ? String(row.approvalStatus) : "MISSING",
            isOnline,
            eligible,
            location,
            activeAssignment: row.assignmentId
              ? {
                  id: String(row.assignmentId),
                  orderNumber: String(row.orderNumber),
                  status: String(row.assignmentStatus),
                }
              : null,
          }) satisfies AdminDeliveryPartnerDto;
          })(),
      ),
    };
  }

  async adminDeliveryFinance(date = new Date().toISOString().slice(0, 10)) {
    const result = await this.pool.query(
      `SELECT u."id", u."displayName", u."status",
              COUNT(a."id") FILTER (WHERE a."status" = 'DELIVERED' AND a."deliveredAt" >= $1::date AND a."deliveredAt" < ($1::date + INTERVAL '1 day'))::int AS "completedRides",
              COALESCE(SUM(CASE WHEN a."status" = 'DELIVERED' AND a."deliveredAt" >= $1::date AND a."deliveredAt" < ($1::date + INTERVAL '1 day') AND o."paymentState" = 'CAPTURED' THEN o."totalMinor" ELSE 0 END), 0)::int AS "paidMinor",
              COALESCE(SUM(CASE WHEN a."status" = 'DELIVERED' AND a."deliveredAt" >= $1::date AND a."deliveredAt" < ($1::date + INTERVAL '1 day') AND o."paymentMethod" = 'COD' THEN o."totalMinor" ELSE 0 END), 0)::int AS "codDeliveredMinor"
       FROM "User" u
       LEFT JOIN "DeliveryAssignment" a ON a."deliveryPartnerId" = u."id"
       LEFT JOIN "Order" o ON o."id" = a."orderId"
       WHERE u."role" = 'DELIVERY_PARTNER'
       GROUP BY u."id", u."displayName", u."status"
       ORDER BY u."createdAt" DESC`,
      [date],
    );
    const partnersFinance = result.rows.map((row) => ({
      deliveryPartnerId: String(row.id),
      displayName: row.displayName ? String(row.displayName) : null,
      accountStatus: String(row.status),
      completedRides: Number(row.completedRides ?? 0),
      paidMinor: Number(row.paidMinor ?? 0),
      codDeliveredMinor: Number(row.codDeliveredMinor ?? 0),
      cashReceivedMinor: null,
      earningsMinor: null,
    }));
    return {
      date,
      currency: "INR" as const,
      sourceNotes: [
        "Completed rides and captured customer payments are derived from delivered assignments and order payment state.",
        "Cash collection and courier payout/earnings are not recorded in the current data model, so those values are unavailable rather than estimated.",
      ],
      summary: {
        partners: partnersFinance.length,
        completedRides: partnersFinance.reduce((sum, partner) => sum + partner.completedRides, 0),
        paidMinor: partnersFinance.reduce((sum, partner) => sum + partner.paidMinor, 0),
        codDeliveredMinor: partnersFinance.reduce(
          (sum, partner) => sum + partner.codDeliveredMinor,
          0,
        ),
        cashReceivedMinor: null,
        earningsMinor: null,
      },
      partnersFinance,
    } satisfies AdminDeliveryFinanceDto;
  }

  private toDto(row: Row): DeliveryLocationDto {
    const active = ["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(
      String(row.assignmentStatus ?? ""),
    );
    const recordedAt = active && row.recordedAt ? new Date(String(row.recordedAt)) : null;
    const freshness = locationFreshness(recordedAt);
    if (!recordedAt || freshness === "UNAVAILABLE") {
      return { freshness: "UNAVAILABLE", recordedAt: null };
    }
    return {
      latitude: Number(row.latitude),
      longitude: Number(row.longitude),
      accuracy: Number(row.accuracy),
      heading: row.heading === null ? null : Number(row.heading),
      speed: row.speed === null ? null : Number(row.speed),
      recordedAt: recordedAt.toISOString(),
      freshness,
    };
  }
}
