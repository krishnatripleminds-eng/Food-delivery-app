import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { ConfigService } from "@nestjs/config";
import { Pool, type PoolClient } from "pg";
import type { Environment } from "../config/environment";
import type { LocationRow, MenuCategoryRow, MenuItemRow, RestaurantRow } from "./restaurant.types";

type UpdateValues = Record<string, unknown>;

@Injectable()
export class RestaurantRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async customerDiscoveryEnabled() {
    const result = await this.pool.query(`SELECT "discoveryEnabled" FROM "PlatformConfiguration" LIMIT 1`);
    return result.rows[0]?.discoveryEnabled !== false;
  }

  async activePlatformCategories() {
    const result = await this.pool.query(`SELECT "id", "name", "classification", "description", "displayOrder" FROM "PlatformCategory" WHERE "active"=true ORDER BY "displayOrder", "name"`);
    return result.rows;
  }

  async ensureMerchant(userId: string, displayName: string | null) {
    const result = await this.pool.query(
      `INSERT INTO "Merchant" ("id", "userId", "displayName", "updatedAt")
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT ("userId") DO UPDATE SET
         "displayName" = COALESCE(EXCLUDED."displayName", "Merchant"."displayName"),
         "updatedAt" = NOW()
       RETURNING "id", "userId", "displayName"`,
      [randomUUID(), userId, displayName],
    );
    return result.rows[0] as { id: string; userId: string; displayName: string | null };
  }

  async listOwnedRestaurants(userId: string) {
    const result = await this.pool.query(
      `SELECT r.* FROM "Restaurant" r
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 ORDER BY r."createdAt" ASC`,
      [userId],
    );
    return result.rows as RestaurantRow[];
  }

  async findOwnedRestaurant(userId: string, restaurantId: string) {
    const result = await this.pool.query(
      `SELECT r.* FROM "Restaurant" r
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 AND r."id" = $2`,
      [userId, restaurantId],
    );
    return (result.rows[0] as RestaurantRow | undefined) ?? null;
  }

  async findRestaurant(restaurantId: string) {
    const result = await this.pool.query(`SELECT * FROM "Restaurant" WHERE "id" = $1`, [
      restaurantId,
    ]);
    return (result.rows[0] as RestaurantRow | undefined) ?? null;
  }

  async listRestaurantsForAdmin() {
    const result = await this.pool.query(`SELECT * FROM "Restaurant" ORDER BY "createdAt" DESC`);
    return result.rows as RestaurantRow[];
  }

  async adminRestaurantDetail(restaurantId: string) {
    const restaurant = await this.findRestaurant(restaurantId);
    if (!restaurant) return null;
    const [locations, categories, items, account] = await Promise.all([
      this.pool.query(`SELECT * FROM "RestaurantLocation" WHERE "restaurantId" = $1 ORDER BY "isPrimary" DESC, "createdAt" ASC`, [restaurantId]),
      this.pool.query(`SELECT c.* FROM "MenuCategory" c JOIN "Menu" menu ON menu."id" = c."menuId" WHERE menu."restaurantId" = $1 ORDER BY c."displayOrder", c."createdAt"`, [restaurantId]),
      this.pool.query(`SELECT i.* FROM "MenuItem" i JOIN "MenuCategory" c ON c."id" = i."categoryId" JOIN "Menu" menu ON menu."id" = c."menuId" WHERE menu."restaurantId" = $1 ORDER BY i."displayOrder", i."createdAt"`, [restaurantId]),
      this.pool.query(`SELECT u."displayName", u."email", u."phone", u."status", u."createdAt"
       FROM "Restaurant" r
       JOIN "Merchant" m ON m."id" = r."merchantId"
       JOIN "User" u ON u."id" = m."userId"
       WHERE r."id" = $1`, [restaurantId]),
    ]);
    return {
      restaurant,
      account: account.rows[0] ?? null,
      locations: locations.rows as LocationRow[],
      categories: categories.rows as MenuCategoryRow[],
      items: items.rows as MenuItemRow[],
    };
  }

  async listPartnerChangesForAdmin(limit = 100) {
    const result = await this.pool.query(
      `SELECT e."id", e."restaurantId", e."eventType", e."entityType", e."entityId", e."changes", e."createdAt",
              r."displayName" AS "restaurantName", r."businessType",
              u."displayName" AS "actorName", u."email" AS "actorEmail", u."role" AS "actorRole",
              e."reviewStatus", e."reviewReason", e."reviewedBy", e."reviewedAt"
       FROM "PartnerAuditEvent" e
       JOIN "Restaurant" r ON r."id" = e."restaurantId"
       LEFT JOIN "User" u ON u."id" = e."actorUserId"
       ORDER BY e."createdAt" DESC
       LIMIT $1`,
      [Math.min(Math.max(limit, 1), 250)],
    );
    return result.rows;
  }

  async reviewPartnerChangeAsAdmin(
    adminUserId: string,
    changeId: string,
    reviewStatus: "APPROVED" | "REJECTED",
    reviewReason?: string,
  ) {
    const result = await this.pool.query(
      `UPDATE "PartnerAuditEvent"
       SET "reviewStatus" = $1, "reviewReason" = $2, "reviewedBy" = $3, "reviewedAt" = NOW()
       WHERE "id" = $4
       RETURNING "id", "reviewStatus", "reviewReason", "reviewedBy", "reviewedAt"`,
      [reviewStatus, reviewReason ?? null, adminUserId, changeId],
    );
    return result.rows[0] ?? null;
  }

  async adminOverview(from: Date, to: Date) {
    const [orders, orderStates, deliveryStates, financials, recentOrders] = await Promise.all([
      this.pool.query(
        `SELECT
           COUNT(*)::int AS "orderCount",
           COUNT(*) FILTER (WHERE "status" = 'DELIVERED')::int AS "completedOrderCount",
           COUNT(*) FILTER (WHERE "status" IN ('CANCELLED', 'REJECTED'))::int AS "cancelledOrderCount",
           COALESCE(SUM("subtotalMinor") FILTER (WHERE "status" NOT IN ('CANCELLED', 'REJECTED')), 0)::int AS "grossOrderValueMinor",
           COALESCE(SUM("platformFeeMinor") FILTER (WHERE "status" NOT IN ('CANCELLED', 'REJECTED') AND "paymentState" IN ('CAPTURED', 'NOT_REQUIRED')), 0)::int AS "recordedPlatformFeeMinor"
         FROM "Order" WHERE "createdAt" >= $1 AND "createdAt" < $2`,
        [from, to],
      ),
      this.pool.query(
        `SELECT "status", COUNT(*)::int AS "count"
         FROM "Order" WHERE "createdAt" >= $1 AND "createdAt" < $2
         GROUP BY "status" ORDER BY "status"`,
        [from, to],
      ),
      this.pool.query(
        `SELECT "status", COUNT(*)::int AS "count"
         FROM "DeliveryAssignment"
         GROUP BY "status" ORDER BY "status"`,
      ),
      this.pool.query(
        `SELECT
           COALESCE(SUM("amountMinor") FILTER (WHERE "status" = 'CAPTURED'), 0)::int AS "successfulOnlineCollectionsMinor",
           COALESCE(SUM("amountMinor") FILTER (WHERE "status" = 'REFUNDED'), 0)::int AS "refundedMinor",
           (SELECT COALESCE(SUM("totalMinor"), 0)::int FROM "Order"
            WHERE "createdAt" >= $1 AND "createdAt" < $2 AND "paymentMethod" = 'COD'
              AND "status" NOT IN ('CANCELLED', 'REJECTED')) AS "codOrderValueMinor"
         FROM "Payment" WHERE "createdAt" >= $1 AND "createdAt" < $2`,
        [from, to],
      ),
      this.pool.query(
        `SELECT "orderNumber", "restaurantNameSnapshot", "totalMinor", "status", "paymentState", "createdAt"
         FROM "Order" WHERE "createdAt" >= $1 AND "createdAt" < $2
         ORDER BY "createdAt" DESC LIMIT 8`,
        [from, to],
      ),
    ]);
    const row = orders.rows[0] as Record<string, unknown>;
    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      orders: {
        total: Number(row.orderCount ?? 0),
        completed: Number(row.completedOrderCount ?? 0),
        cancelled: Number(row.cancelledOrderCount ?? 0),
        byStatus: orderStates.rows.map((item) => ({
          status: String(item.status),
          count: Number(item.count),
        })),
      },
      financials: {
        grossOrderValueMinor: Number(row.grossOrderValueMinor ?? 0),
        recordedPlatformFeeMinor: Number(row.recordedPlatformFeeMinor ?? 0),
        successfulOnlineCollectionsMinor: Number(
          financials.rows[0]?.successfulOnlineCollectionsMinor ?? 0,
        ),
        refundedMinor: Number(financials.rows[0]?.refundedMinor ?? 0),
        codOrderValueMinor: Number(financials.rows[0]?.codOrderValueMinor ?? 0),
      },
      delivery: {
        active: deliveryStates.rows
          .filter((item) =>
            ["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(String(item.status)),
          )
          .reduce((total, item) => total + Number(item.count), 0),
        byStatus: deliveryStates.rows.map((item) => ({
          status: String(item.status),
          count: Number(item.count),
        })),
      },
      recentOrders: recentOrders.rows.map((item) => ({
        orderNumber: String(item.orderNumber),
        restaurantName: String(item.restaurantNameSnapshot),
        totalMinor: Number(item.totalMinor),
        status: String(item.status),
        paymentState: String(item.paymentState),
        createdAt: new Date(String(item.createdAt)).toISOString(),
      })),
    };
  }

  async updateApprovalAsAdmin(actorUserId: string, restaurantId: string, approvalStatus: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE "Restaurant" SET "approvalStatus" = $2::"RestaurantApprovalStatus",
           "publicationStatus" = CASE WHEN $2::"RestaurantApprovalStatus" = 'SUSPENDED' THEN 'UNPUBLISHED_BY_PLATFORM'::"RestaurantPublicationStatus" ELSE "publicationStatus" END,
           "operationalStatus" = CASE WHEN $2::"RestaurantApprovalStatus" = 'SUSPENDED' THEN 'PAUSED'::"RestaurantOperationalStatus" ELSE "operationalStatus" END,
           "updatedAt" = NOW()
         WHERE "id" = $1 RETURNING *`,
        [restaurantId, approvalStatus],
      );
      const restaurant = result.rows[0] as RestaurantRow | undefined;
      if (restaurant) {
        await this.insertAudit(
          client,
          restaurantId,
          actorUserId,
          `RESTAURANT_${approvalStatus}`,
          "Restaurant",
          restaurantId,
          { approvalStatus },
          "APPROVED",
        );
      }
      await client.query("COMMIT");
      return restaurant ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async createRestaurant(
    userId: string,
    merchantId: string,
    input: {
      businessType: string;
      displayName: string;
      description: string | null;
      slug: string;
    },
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const id = randomUUID();
      const created = await client.query(
        `INSERT INTO "Restaurant" ("id", "merchantId", "businessType", "displayName", "description", "slug", "updatedAt")
         VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
        [id, merchantId, input.businessType, input.displayName, input.description, input.slug],
      );
      await client.query(
        `INSERT INTO "Menu" ("id", "restaurantId", "updatedAt") VALUES ($1, $2, NOW())`,
        [randomUUID(), id],
      );
      await this.insertAudit(client, id, userId, "RESTAURANT_CREATED", "Restaurant", id, {
        displayName: input.displayName,
        slug: input.slug,
      });
      await client.query("COMMIT");
      return created.rows[0] as RestaurantRow;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async updateOwnedRestaurant(
    userId: string,
    restaurantId: string,
    values: UpdateValues,
    eventType: string,
  ) {
    const keys = Object.keys(values);
    if (!keys.length) return this.findOwnedRestaurant(userId, restaurantId);
    const assignments = keys.map((key, index) => `"${key}" = $${index + 3}`).join(", ");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE "Restaurant" r SET ${assignments}, "updatedAt" = NOW()
         FROM "Merchant" m
         WHERE r."merchantId" = m."id" AND m."userId" = $1 AND r."id" = $2
         RETURNING r.*`,
        [userId, restaurantId, ...keys.map((key) => values[key])],
      );
      if (result.rows[0]) {
        await this.insertAudit(
          client,
          restaurantId,
          userId,
          eventType,
          "Restaurant",
          restaurantId,
          values,
        );
      }
      await client.query("COMMIT");
      return (result.rows[0] as RestaurantRow | undefined) ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async ownedMenu(userId: string, restaurantId: string) {
    const categories = await this.pool.query(
      `SELECT c.* FROM "MenuCategory" c
       JOIN "Menu" menu ON menu."id" = c."menuId"
       JOIN "Restaurant" r ON r."id" = menu."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 AND r."id" = $2
       ORDER BY c."displayOrder", c."createdAt"`,
      [userId, restaurantId],
    );
    const items = await this.pool.query(
      `SELECT i.* FROM "MenuItem" i
       JOIN "MenuCategory" c ON c."id" = i."categoryId"
       JOIN "Menu" menu ON menu."id" = c."menuId"
       JOIN "Restaurant" r ON r."id" = menu."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 AND r."id" = $2
       ORDER BY i."displayOrder", i."createdAt"`,
      [userId, restaurantId],
    );
    return {
      categories: categories.rows as MenuCategoryRow[],
      items: items.rows as MenuItemRow[],
    };
  }

  async createCategory(
    userId: string,
    restaurantId: string,
    input: { name: string; description: string | null; displayOrder: number },
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `INSERT INTO "MenuCategory" ("id", "menuId", "name", "description", "displayOrder", "updatedAt")
         SELECT $3, menu."id", $4, $5, $6, NOW()
         FROM "Menu" menu
         JOIN "Restaurant" r ON r."id" = menu."restaurantId"
         JOIN "Merchant" m ON m."id" = r."merchantId"
         WHERE m."userId" = $1 AND r."id" = $2
         RETURNING *`,
        [userId, restaurantId, randomUUID(), input.name, input.description, input.displayOrder],
      );
      const category = result.rows[0] as MenuCategoryRow | undefined;
      if (category) {
        await this.insertAudit(
          client,
          restaurantId,
          userId,
          "MENU_CATEGORY_CREATED",
          "MenuCategory",
          category.id,
          input,
        );
      }
      await client.query("COMMIT");
      return category ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async updateOwnedCategory(
    userId: string,
    categoryId: string,
    values: UpdateValues,
    eventType = "MENU_CATEGORY_CHANGED",
  ) {
    const keys = Object.keys(values);
    if (!keys.length) return null;
    const assignments = keys.map((key, index) => `"${key}" = $${index + 3}`).join(", ");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE "MenuCategory" c SET ${assignments}, "updatedAt" = NOW()
         FROM "Menu" menu, "Restaurant" r, "Merchant" m
         WHERE c."menuId" = menu."id" AND menu."restaurantId" = r."id"
           AND r."merchantId" = m."id" AND m."userId" = $1 AND c."id" = $2
         RETURNING c.*, r."id" AS "restaurantId"`,
        [userId, categoryId, ...keys.map((key) => values[key])],
      );
      const category = result.rows[0] as (MenuCategoryRow & { restaurantId: string }) | undefined;
      if (category) {
        await this.insertAudit(
          client,
          category.restaurantId,
          userId,
          eventType,
          "MenuCategory",
          category.id,
          values,
        );
      }
      await client.query("COMMIT");
      return category ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteOwnedCategory(userId: string, categoryId: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `DELETE FROM "MenuCategory" c
         USING "Menu" menu, "Restaurant" r, "Merchant" m
         WHERE c."menuId" = menu."id" AND menu."restaurantId" = r."id"
           AND r."merchantId" = m."id" AND m."userId" = $1 AND c."id" = $2
         RETURNING c."id", r."id" AS "restaurantId"`,
        [userId, categoryId],
      );
      const deleted = result.rows[0] as { id: string; restaurantId: string } | undefined;
      if (deleted) {
        await this.insertAudit(
          client,
          deleted.restaurantId,
          userId,
          "MENU_CATEGORY_DELETED",
          "MenuCategory",
          deleted.id,
          null,
        );
      }
      await client.query("COMMIT");
      return Boolean(deleted);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async createItem(
    userId: string,
    restaurantId: string,
    input: {
      categoryId: string;
      name: string;
      description: string | null;
      imageUrl: string | null;
      priceMinor: number;
      currency: string;
      dietaryType: string;
      servingUnit: string;
      customizationOptions: unknown;
      availability: string;
      displayOrder: number;
    },
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `INSERT INTO "MenuItem" ("id", "categoryId", "name", "description", "imageUrl", "priceMinor", "currency", "dietaryType", "servingUnit", "customizationOptions", "availability", "displayOrder", "updatedAt")
         SELECT $4, c."id", $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW()
         FROM "MenuCategory" c
         JOIN "Menu" menu ON menu."id" = c."menuId"
         JOIN "Restaurant" r ON r."id" = menu."restaurantId"
         JOIN "Merchant" m ON m."id" = r."merchantId"
         WHERE m."userId" = $1 AND r."id" = $2 AND c."id" = $3
         RETURNING *`,
        [
          userId,
          restaurantId,
          input.categoryId,
          randomUUID(),
          input.name,
          input.description,
          input.imageUrl,
          input.priceMinor,
          input.currency,
          input.dietaryType,
          input.servingUnit,
          input.customizationOptions ? JSON.stringify(input.customizationOptions) : null,
          input.availability,
          input.displayOrder,
        ],
      );
      const item = result.rows[0] as MenuItemRow | undefined;
      if (item) {
        await this.insertAudit(
          client,
          restaurantId,
          userId,
          "MENU_ITEM_CREATED",
          "MenuItem",
          item.id,
          {
            name: item.name,
            priceMinor: item.priceMinor,
          },
        );
      }
      await client.query("COMMIT");
      return item ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async updateOwnedMenuItem(
    userId: string,
    itemId: string,
    values: UpdateValues,
    eventType: string,
  ) {
    const keys = Object.keys(values);
    if (!keys.length) return null;
    const assignments = keys.map((key, index) => `"${key}" = $${index + 3}`).join(", ");
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE "MenuItem" i SET ${assignments}, "updatedAt" = NOW()
         FROM "MenuCategory" c, "Menu" menu, "Restaurant" r, "Merchant" m
         WHERE i."categoryId" = c."id" AND c."menuId" = menu."id"
           AND menu."restaurantId" = r."id" AND r."merchantId" = m."id"
           AND m."userId" = $1 AND i."id" = $2
         RETURNING i.*, r."id" AS "restaurantId"`,
        [
          userId,
          itemId,
          ...keys.map((key) =>
            key === "customizationOptions" && values[key] !== null
              ? JSON.stringify(values[key])
              : values[key],
          ),
        ],
      );
      const item = result.rows[0] as (MenuItemRow & { restaurantId: string }) | undefined;
      if (item) {
        await this.insertAudit(
          client,
          item.restaurantId,
          userId,
          eventType,
          "MenuItem",
          item.id,
          values,
        );
      }
      await client.query("COMMIT");
      return item ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteOwnedMenuItem(userId: string, itemId: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `DELETE FROM "MenuItem" i
         USING "MenuCategory" c, "Menu" menu, "Restaurant" r, "Merchant" m
         WHERE i."categoryId" = c."id" AND c."menuId" = menu."id"
           AND menu."restaurantId" = r."id" AND r."merchantId" = m."id"
           AND m."userId" = $1 AND i."id" = $2
         RETURNING i."id", r."id" AS "restaurantId"`,
        [userId, itemId],
      );
      const deleted = result.rows[0] as { id: string; restaurantId: string } | undefined;
      if (deleted) {
        await this.insertAudit(
          client,
          deleted.restaurantId,
          userId,
          "MENU_ITEM_DELETED",
          "MenuItem",
          deleted.id,
          null,
        );
      }
      await client.query("COMMIT");
      return Boolean(deleted);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async ownedLocations(userId: string, restaurantId: string) {
    const result = await this.pool.query(
      `SELECT l.* FROM "RestaurantLocation" l
       JOIN "Restaurant" r ON r."id" = l."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE m."userId" = $1 AND r."id" = $2
       ORDER BY l."isPrimary" DESC, l."createdAt" ASC`,
      [userId, restaurantId],
    );
    return result.rows as LocationRow[];
  }

  async createLocation(userId: string, restaurantId: string, input: UpdateValues) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      if (input.isPrimary) {
        await client.query(
          `UPDATE "RestaurantLocation" l SET "isPrimary" = false, "updatedAt" = NOW()
           FROM "Restaurant" r, "Merchant" m
           WHERE l."restaurantId" = r."id" AND r."merchantId" = m."id"
             AND m."userId" = $1 AND r."id" = $2`,
          [userId, restaurantId],
        );
      }
      const result = await client.query(
        `INSERT INTO "RestaurantLocation" ("id", "restaurantId", "label", "addressLine1", "addressLine2", "locality", "city", "region", "postalCode", "countryCode", "latitude", "longitude", "placeId", "isPrimary", "updatedAt")
         SELECT $3, r."id", $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, NOW()
         FROM "Restaurant" r JOIN "Merchant" m ON m."id" = r."merchantId"
         WHERE m."userId" = $1 AND r."id" = $2 RETURNING *`,
        [
          userId,
          restaurantId,
          randomUUID(),
          input.label,
          input.addressLine1,
          input.addressLine2,
          input.locality,
          input.city,
          input.region,
          input.postalCode,
          input.countryCode,
          input.latitude,
          input.longitude,
          input.placeId,
          input.isPrimary,
        ],
      );
      const location = result.rows[0] as LocationRow | undefined;
      if (location) {
        await this.insertAudit(
          client,
          restaurantId,
          userId,
          "RESTAURANT_LOCATION_CREATED",
          "RestaurantLocation",
          location.id,
          input,
        );
      }
      await client.query("COMMIT");
      return location ?? null;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async publicRestaurants(slug?: string) {
    const values = slug ? [slug] : [];
    const slugFilter = slug ? `AND r."slug" = $1` : "";
    const result = await this.pool.query(
      `SELECT r.*, location.data AS location
       FROM "Restaurant" r
       LEFT JOIN LATERAL (
         SELECT json_build_object(
           'id', l."id", 'addressLine1', l."addressLine1", 'addressLine2', l."addressLine2",
           'locality', l."locality", 'city', l."city", 'region', l."region",
           'postalCode', l."postalCode", 'countryCode', l."countryCode",
           'latitude', l."latitude", 'longitude', l."longitude", 'placeId', l."placeId",
           'isPrimary', l."isPrimary"
         ) AS data
         FROM "RestaurantLocation" l WHERE l."restaurantId" = r."id"
         ORDER BY l."isPrimary" DESC, l."createdAt" ASC LIMIT 1
       ) location ON true
       WHERE r."approvalStatus" = 'APPROVED'
         AND r."publicationStatus" = 'PUBLISHED'
         ${slugFilter}
       ORDER BY r."displayName" ASC`,
      values,
    );
    return result.rows as RestaurantRow[];
  }

  async publicMenu(slug: string) {
    const categories = await this.pool.query(
      `SELECT c.* FROM "MenuCategory" c
       JOIN "Menu" menu ON menu."id" = c."menuId"
       JOIN "Restaurant" r ON r."id" = menu."restaurantId"
       WHERE r."slug" = $1 AND r."approvalStatus" = 'APPROVED'
         AND r."publicationStatus" = 'PUBLISHED'
         AND c."publicationStatus" = 'PUBLISHED'
       ORDER BY c."displayOrder", c."createdAt"`,
      [slug],
    );
    const items = await this.pool.query(
      `SELECT i.* FROM "MenuItem" i
       JOIN "MenuCategory" c ON c."id" = i."categoryId"
       JOIN "Menu" menu ON menu."id" = c."menuId"
       JOIN "Restaurant" r ON r."id" = menu."restaurantId"
       WHERE r."slug" = $1 AND r."approvalStatus" = 'APPROVED'
         AND r."publicationStatus" = 'PUBLISHED'
         AND c."publicationStatus" = 'PUBLISHED'
         AND i."publicationStatus" = 'PUBLISHED'
       ORDER BY i."displayOrder", i."createdAt"`,
      [slug],
    );
    return {
      categories: categories.rows as MenuCategoryRow[],
      items: items.rows as MenuItemRow[],
    };
  }

  private async insertAudit(
    client: PoolClient,
    restaurantId: string,
    actorUserId: string,
    eventType: string,
    entityType: string,
    entityId: string,
    changes: unknown,
    reviewStatus: "PENDING" | "APPROVED" = "PENDING",
  ) {
    await client.query(
      `INSERT INTO "PartnerAuditEvent" ("id", "restaurantId", "actorUserId", "eventType", "entityType", "entityId", "changes", "reviewStatus")
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        randomUUID(),
        restaurantId,
        actorUserId,
        eventType,
        entityType,
        entityId,
        JSON.stringify(changes),
        reviewStatus,
      ],
    );
  }
  async latestOnboardingApplication(restaurantId: string) {
    const result = await this.pool.query(
      `SELECT e."id", e."createdAt", e."changes",
              u."id" AS "submittedById", u."displayName" AS "submittedByName", u."email" AS "submittedByEmail"
       FROM "PartnerAuditEvent" e
       LEFT JOIN "User" u ON u."id" = e."actorUserId"
       WHERE e."restaurantId" = $1 AND e."eventType" = 'RESTAURANT_ONBOARDING_SUBMITTED'
       ORDER BY e."createdAt" DESC
       LIMIT 1`,
      [restaurantId],
    );
    const row = result.rows[0] as {
      id: string;
      createdAt: Date | string;
      changes: unknown;
      submittedById: string | null;
      submittedByName: string | null;
      submittedByEmail: string | null;
    } | undefined;
    if (!row) return null;
    return {
      id: row.id,
      submittedAt: new Date(row.createdAt).toISOString(),
      submittedBy: row.submittedById
        ? { id: row.submittedById, name: row.submittedByName, email: row.submittedByEmail }
        : null,
      details: row.changes,
    };
  }

  async recordOnboardingApplication(
    actorUserId: string,
    restaurantId: string,
    application: Record<string, unknown>,
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const restaurant = await client.query(
        `SELECT "id" FROM "Restaurant" WHERE "id" = $1 FOR UPDATE`,
        [restaurantId],
      );
      if (!restaurant.rows[0]) {
        await client.query("ROLLBACK");
        return false;
      }
      await this.insertAudit(
        client,
        restaurantId,
        actorUserId,
        "RESTAURANT_ONBOARDING_SUBMITTED",
        "RestaurantOnboarding",
        restaurantId,
        application,
      );
      await client.query("COMMIT");
      return true;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

}
