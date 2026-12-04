import { randomUUID } from "node:crypto";
import { ConflictException, ForbiddenException, Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Pool } from "pg";

@Injectable()
export class AdminPlatformRepository {
  private readonly pool: Pool;
  constructor(@Inject(ConfigService) config: ConfigService) {
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
  }

  async listCustomerAccounts(input: { page: number; pageSize: number; status?: string; search?: string }) {
    const offset = (input.page - 1) * input.pageSize;
    const status = input.status || null;
    const search = input.search?.trim() ? `%${input.search.trim()}%` : null;
    const [rows, count] = await Promise.all([
      this.pool.query(
        `SELECT u."id", u."displayName",
                CASE WHEN u."email" IS NULL THEN NULL ELSE substring(u."email" from 1 for 1) || '••••@' || split_part(u."email",'@',2) END AS "email",
                u."status", u."createdAt", u."updatedAt",
                (SELECT COUNT(*)::int FROM "Order" o WHERE o."customerId" = u."id") AS "orderCount",
                EXISTS (SELECT 1 FROM "Order" o WHERE o."customerId" = u."id"
                  AND o."status" IN ('PLACED','ACCEPTED','PREPARING','READY_FOR_PICKUP','ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY')) AS "hasActiveOrder"
         FROM "User" u WHERE u."role" = 'CUSTOMER'
           AND ($1::text IS NULL OR u."status"::text = $1)
           AND ($2::text IS NULL OR COALESCE(u."displayName",'') ILIKE $2 OR COALESCE(u."email",'') ILIKE $2 OR COALESCE(u."phone",'') ILIKE $2)
         ORDER BY u."createdAt" DESC LIMIT $3 OFFSET $4`,
        [status, search, input.pageSize, offset],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS total FROM "User" u WHERE u."role" = 'CUSTOMER'
           AND ($1::text IS NULL OR u."status"::text = $1)
           AND ($2::text IS NULL OR COALESCE(u."displayName",'') ILIKE $2 OR COALESCE(u."email",'') ILIKE $2 OR COALESCE(u."phone",'') ILIKE $2)`,
        [status, search],
      ),
    ]);
    return { page: input.page, pageSize: input.pageSize, total: Number(count.rows[0]?.total ?? 0), records: rows.rows };
  }

  async customerDetail(userId: string) {
    const customerResult = await this.pool.query(
      `SELECT "id", "displayName", "email", "phone", "status", "foodPreference",
              "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"
       FROM "User" WHERE "id" = $1 AND "role" = 'CUSTOMER'`,
      [userId],
    );
    const customer = customerResult.rows[0] as Record<string, unknown> | undefined;
    if (!customer) return null;

    const [ordersResult, addressesResult, supportResult, reviewsResult, totalsResult] = await Promise.all([
      this.pool.query(
        `SELECT o."id", o."orderNumber", o."status", o."currency", o."subtotalMinor",
                o."discountMinor", o."deliveryFeeMinor", o."taxMinor", o."totalMinor",
                o."paymentMethod", o."paymentState", o."createdAt", o."updatedAt",
                o."restaurantNameSnapshot" AS "restaurantName",
                o."restaurantAreaSnapshot" AS "restaurantArea",
                a."status" AS "deliveryStatus", courier."displayName" AS "deliveryPartnerName",
                COALESCE((
                  SELECT json_agg(json_build_object(
                    'name', i."nameSnapshot", 'quantity', i."quantity",
                    'unitPriceMinor', i."unitPriceMinor", 'lineTotalMinor', i."lineTotalMinor",
                    'customizations', COALESCE((
                      SELECT json_agg(json_build_object('group', c."groupNameSnapshot", 'option', c."optionNameSnapshot"))
                      FROM "OrderItemCustomizationSnapshot" c WHERE c."orderItemId" = i."id"
                    ), '[]'::json)
                  ) ORDER BY i."createdAt")
                  FROM "OrderItem" i WHERE i."orderId" = o."id"
                ), '[]'::json) AS items,
                COALESCE((
                  SELECT json_agg(json_build_object('status', e."toStatus", 'at', e."createdAt") ORDER BY e."createdAt")
                  FROM "OrderStatusEvent" e WHERE e."orderId" = o."id"
                ), '[]'::json) AS timeline
         FROM "Order" o
         LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
         LEFT JOIN "User" courier ON courier."id" = a."deliveryPartnerId"
         WHERE o."customerId" = $1
         ORDER BY o."createdAt" DESC LIMIT 100`,
        [userId],
      ),
      this.pool.query(
        `SELECT "id", "label", "recipientName", "locality", "city", "state", "postalCode", "isDefault", "createdAt"
         FROM "DeliveryAddress" WHERE "userId" = $1 ORDER BY "isDefault" DESC, "updatedAt" DESC`,
        [userId],
      ),
      this.pool.query(
        `SELECT t."reference", t."category", t."description", t."status", t."createdAt",
                o."orderNumber"
         FROM "SupportTicket" t LEFT JOIN "Order" o ON o."id" = t."orderId"
         WHERE t."customerId" = $1 ORDER BY t."createdAt" DESC LIMIT 50`,
        [userId],
      ),
      this.pool.query(
        `SELECT r."restaurantRating", r."deliveryRating", r."comment", r."createdAt",
                o."orderNumber", o."restaurantNameSnapshot" AS "restaurantName"
         FROM "OrderReview" r JOIN "Order" o ON o."id" = r."orderId"
         WHERE r."customerId" = $1 ORDER BY r."createdAt" DESC LIMIT 50`,
        [userId],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS "orderCount",
                COUNT(*) FILTER (WHERE "status" = 'DELIVERED')::int AS "deliveredCount",
                COALESCE(SUM("totalMinor") FILTER (WHERE "status" = 'DELIVERED'), 0)::bigint AS "lifetimeSpendMinor"
         FROM "Order" WHERE "customerId" = $1`,
        [userId],
      ),
    ]);

    return {
      customer: {
        ...customer,
        foodInterests: Array.isArray(customer.foodInterests) ? customer.foodInterests : [],
        createdAt: new Date(String(customer.createdAt)).toISOString(),
        updatedAt: new Date(String(customer.updatedAt)).toISOString(),
      },
      summary: {
        orderCount: Number(totalsResult.rows[0]?.orderCount ?? 0),
        deliveredCount: Number(totalsResult.rows[0]?.deliveredCount ?? 0),
        lifetimeSpendMinor: Number(totalsResult.rows[0]?.lifetimeSpendMinor ?? 0),
      },
      orders: ordersResult.rows,
      savedAddresses: addressesResult.rows,
      supportTickets: supportResult.rows,
      reviews: reviewsResult.rows,
    };
  }

  async setCustomerStatus(userId: string, status: "ACTIVE" | "SUSPENDED", actorId: string, reason: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query(
        `SELECT "id", "role", "status" FROM "User" WHERE "id" = $1 FOR UPDATE`, [userId],
      );
      const user = found.rows[0] as Record<string, unknown> | undefined;
      if (!user || user.role !== "CUSTOMER") { await client.query("COMMIT"); return null; }
      if (userId === actorId) throw new ForbiddenException("An administrator cannot suspend their own account.");
      if (user.status === status) {
        await client.query("COMMIT");
        return { id: userId, status };
      }
      if (status === "SUSPENDED") {
        const activeOrder = await client.query(
          `SELECT 1 FROM "Order" WHERE "customerId" = $1
           AND "status" IN ('PLACED','ACCEPTED','PREPARING','READY_FOR_PICKUP','ASSIGNED','PICKED_UP','OUT_FOR_DELIVERY') LIMIT 1`,
          [userId],
        );
        if (activeOrder.rowCount) throw new ConflictException("Resolve the customer's active order before suspending the account.");
      }
      await client.query(`UPDATE "User" SET "status" = $1, "updatedAt" = NOW() WHERE "id" = $2`, [status, userId]);
      await client.query(
        `INSERT INTO "PlatformAuditEvent" ("id","actorUserId","eventType","entityType","entityId","changes")
         VALUES ($1,$2,$3,'User',$4,$5::jsonb)`,
        [randomUUID(), actorId, status === "SUSPENDED" ? "CUSTOMER_ACCOUNT_SUSPENDED" : "CUSTOMER_ACCOUNT_RESTORED", userId, JSON.stringify({ previousStatus: user.status, status, reason })],
      );
      await client.query("COMMIT");
      return { id: userId, status };
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally { client.release(); }
  }

  async listAuditEvents(input: { page: number; pageSize: number; eventType?: string; entityType?: string }) {
    const offset = (input.page - 1) * input.pageSize;
    const eventType = input.eventType?.trim() || null;
    const entityType = input.entityType?.trim() || null;
    const [rows, count] = await Promise.all([
      this.pool.query(
        `SELECT a."id", a."eventType", a."entityType", a."entityId", a."changes", a."createdAt",
                u."displayName" AS "actorName",
                CASE WHEN u."email" IS NULL THEN NULL ELSE substring(u."email" from 1 for 1) || '••••@' || split_part(u."email",'@',2) END AS "actorEmail"
         FROM "PlatformAuditEvent" a JOIN "User" u ON u."id" = a."actorUserId"
         WHERE ($1::text IS NULL OR a."eventType" ILIKE '%' || $1 || '%')
           AND ($2::text IS NULL OR a."entityType" = $2)
         ORDER BY a."createdAt" DESC LIMIT $3 OFFSET $4`,
        [eventType, entityType, input.pageSize, offset],
      ),
      this.pool.query(
        `SELECT COUNT(*)::int AS total FROM "PlatformAuditEvent" a
         WHERE ($1::text IS NULL OR a."eventType" ILIKE '%' || $1 || '%')
           AND ($2::text IS NULL OR a."entityType" = $2)`,
        [eventType, entityType],
      ),
    ]);
    const redact = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(redact);
      if (!value || typeof value !== "object") return value;
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [
        key,
        /aadhaar|pan|licen[cs]e|bank|accountnumber|phone|email|address|document|secret|token|password|privatekey/i.test(key)
          ? "[REDACTED]" : redact(item),
      ]));
    };
    return {
      page: input.page, pageSize: input.pageSize, total: Number(count.rows[0]?.total ?? 0),
      records: rows.rows.map((row) => ({ ...row, changes: redact(row.changes) })),
    };
  }

  async getConfiguration() {
    const result = await this.pool.query(`SELECT * FROM "PlatformConfiguration" LIMIT 1`);
    if (result.rows[0]) return result.rows[0];
    const created = await this.pool.query(
      `INSERT INTO "PlatformConfiguration" ("id") VALUES ($1) RETURNING *`,
      [randomUUID()],
    );
    return created.rows[0];
  }

  async updateConfiguration(values: Record<string, unknown>, actorId: string) {
    const configuration = await this.getConfiguration();
    const result = await this.pool.query(
      `UPDATE "PlatformConfiguration" SET "platformName"=$1,"defaultCurrency"=$2,"serviceRadiusKm"=$3,"discoveryEnabled"=$4,"customerCancellationWindowMinutes"=COALESCE($5,"customerCancellationWindowMinutes"),"customerPreparationCancellationWindowMinutes"=COALESCE($6,"customerPreparationCancellationWindowMinutes"),"updatedByUserId"=$7,"updatedAt"=NOW() WHERE "id"=$8 RETURNING *`,
      [values.platformName, values.defaultCurrency, values.serviceRadiusKm, values.discoveryEnabled, values.customerCancellationWindowMinutes, values.customerPreparationCancellationWindowMinutes, actorId, configuration.id],
    );
    await this.audit(actorId, "PLATFORM_CONFIGURATION_UPDATED", "PlatformConfiguration", String(configuration.id), values);
    return result.rows[0];
  }

  async listCategories() {
    const result = await this.pool.query(`SELECT * FROM "PlatformCategory" ORDER BY "displayOrder", "name"`);
    return result.rows;
  }
  async createCategory(values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(
      `INSERT INTO "PlatformCategory" ("id","name","classification","description","active","displayOrder") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [randomUUID(), values.name, values.classification, values.description ?? null, values.active ?? true, values.displayOrder ?? 0],
    );
    await this.audit(actorId, "PLATFORM_CATEGORY_CREATED", "PlatformCategory", String(result.rows[0].id), values);
    return result.rows[0];
  }
  async updateCategory(id: string, values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(
      `UPDATE "PlatformCategory" SET "name"=COALESCE($1,"name"),"classification"=COALESCE($2,"classification"),"description"=COALESCE($3,"description"),"active"=COALESCE($4,"active"),"displayOrder"=COALESCE($5,"displayOrder"),"updatedAt"=NOW() WHERE "id"=$6 RETURNING *`,
      [values.name ?? null, values.classification ?? null, values.description ?? null, values.active ?? null, values.displayOrder ?? null, id],
    );
    if (result.rows[0]) await this.audit(actorId, "PLATFORM_CATEGORY_UPDATED", "PlatformCategory", id, values);
    return result.rows[0] ?? null;
  }
  async listZones() {
    const result = await this.pool.query(`SELECT * FROM "ServiceZone" ORDER BY "name"`);
    return result.rows.map((row) => this.zoneResponse(row));
  }
  async listActiveZones() {
    const result = await this.pool.query(`SELECT * FROM "ServiceZone" WHERE "active"=true ORDER BY "name"`);
    return result.rows.map((row) => this.zoneResponse(row));
  }
  async createZone(values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(
      `INSERT INTO "ServiceZone" ("id","name","city","latitude","longitude","radiusKm","active") VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [randomUUID(), values.name, values.city, values.latitude ?? null, values.longitude ?? null, values.radiusKm, values.active ?? true],
    );
    await this.audit(actorId, "SERVICE_ZONE_CREATED", "ServiceZone", String(result.rows[0].id), values);
    return this.zoneResponse(result.rows[0]);
  }
  async updateZone(id: string, values: Record<string, unknown>, actorId: string) {
    const fields: string[] = [];
    const params: unknown[] = [];
    const set = (column: string, value: unknown) => {
      fields.push(`"${column}"=$${params.length + 1}`);
      params.push(value);
    };

    if (values.name !== undefined) set("name", values.name);
    if (values.city !== undefined) set("city", values.city);
    if (values.latitude !== undefined) set("latitude", values.latitude);
    if (values.longitude !== undefined) set("longitude", values.longitude);
    if (values.radiusKm !== undefined) set("radiusKm", values.radiusKm);
    if (values.active !== undefined) set("active", values.active);

    if (!fields.length) {
      const existing = await this.pool.query(`SELECT * FROM "ServiceZone" WHERE "id"=$1`, [id]);
      return existing.rows[0] ? this.zoneResponse(existing.rows[0]) : null;
    }

    fields.push('"updatedAt"=NOW()');
    params.push(id);
    const result = await this.pool.query(
      `UPDATE "ServiceZone" SET ${fields.join(",")} WHERE "id"=$${params.length} RETURNING *`,
      params,
    );
    if (result.rows[0]) await this.audit(actorId, "SERVICE_ZONE_UPDATED", "ServiceZone", id, values);
    return result.rows[0] ? this.zoneResponse(result.rows[0]) : null;
  }

  private zoneResponse(row: Record<string, unknown>) {
    const latitude = row.latitude === null || row.latitude === undefined ? null : Number(row.latitude);
    const longitude = row.longitude === null || row.longitude === undefined ? null : Number(row.longitude);
    return {
      ...row,
      radiusKm: Number(row.radiusKm),
      coordinate:
        latitude !== null && longitude !== null && Number.isFinite(latitude) && Number.isFinite(longitude)
          ? { latitude, longitude }
          : undefined,
    };
  }
  async listOffers() {
    const result = await this.pool.query(`SELECT * FROM "PlatformOffer" ORDER BY "startsAt" DESC`);
    return result.rows;
  }
  async publicOffers() {
    const result = await this.pool.query(`SELECT "id","title","description","bannerText","couponCode","discountMinor","discountPercent","startsAt","endsAt" FROM "PlatformOffer" WHERE "active"=true AND "published"=true AND "startsAt"<=NOW() AND "endsAt">NOW() ORDER BY "displayPriority" DESC, "startsAt" DESC`);
    return result.rows;
  }
  async listContent(kind?: string, publishedOnly = false) {
    const params: unknown[] = [];
    const where: string[] = [];
    if (kind) { params.push(kind); where.push(`"kind"=$${params.length}`); }
    if (publishedOnly) where.push(`"published"=true AND "visible"=true`);
    const result = await this.pool.query(`SELECT * FROM "PlatformContentItem" ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY "displayOrder","createdAt"`, params);
    return result.rows;
  }
  async createContent(values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(`INSERT INTO "PlatformContentItem" ("id","kind","sectionKey","title","label","body","destination","displayOrder","visible","published") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [randomUUID(), values.kind, values.sectionKey ?? null, values.title ?? null, values.label ?? null, values.body ?? null, values.destination ?? null, values.displayOrder ?? 0, values.visible ?? true, values.published ?? false]);
    await this.audit(actorId, "PLATFORM_CONTENT_CREATED", "PlatformContentItem", String(result.rows[0].id), values); return result.rows[0];
  }
  async updateContent(id: string, values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(`UPDATE "PlatformContentItem" SET "kind"=COALESCE($1,"kind"),"sectionKey"=COALESCE($2,"sectionKey"),"title"=COALESCE($3,"title"),"label"=COALESCE($4,"label"),"body"=COALESCE($5,"body"),"destination"=COALESCE($6,"destination"),"displayOrder"=COALESCE($7,"displayOrder"),"visible"=COALESCE($8,"visible"),"published"=COALESCE($9,"published"),"updatedAt"=NOW() WHERE "id"=$10 RETURNING *`, [values.kind ?? null, values.sectionKey ?? null, values.title ?? null, values.label ?? null, values.body ?? null, values.destination ?? null, values.displayOrder ?? null, values.visible ?? null, values.published ?? null, id]);
    if (result.rows[0]) await this.audit(actorId, "PLATFORM_CONTENT_UPDATED", "PlatformContentItem", id, values); return result.rows[0] ?? null;
  }
  async listFeeRules() { return (await this.pool.query(`SELECT * FROM "PlatformFeeRule" ORDER BY "priority","startsAt" DESC`)).rows; }
  async listTaxRules() { return (await this.pool.query(`SELECT * FROM "PlatformTaxRule" ORDER BY "priority","startsAt" DESC`)).rows; }
  async createFeeRule(values: Record<string, unknown>, actorId: string) { const row = (await this.pool.query(`INSERT INTO "PlatformFeeRule" ("id","name","kind","amountMinor","rateBasisPoints","applicability","startsAt","endsAt","priority","active") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [randomUUID(), values.name, values.kind, values.amountMinor ?? null, values.rateBasisPoints ?? null, values.applicability ?? "ALL", values.startsAt, values.endsAt ?? null, values.priority ?? 0, values.active ?? false])).rows[0]; await this.audit(actorId, "FEE_RULE_CREATED", "PlatformFeeRule", String(row.id), values); return row; }
  async createTaxRule(values: Record<string, unknown>, actorId: string) { const row = (await this.pool.query(`INSERT INTO "PlatformTaxRule" ("id","name","kind","rateBasisPoints","amountMinor","applicability","startsAt","endsAt","priority","active") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`, [randomUUID(), values.name, values.kind, values.rateBasisPoints ?? null, values.amountMinor ?? null, values.applicability ?? "SUBTOTAL_AFTER_DISCOUNT", values.startsAt, values.endsAt ?? null, values.priority ?? 0, values.active ?? false])).rows[0]; await this.audit(actorId, "TAX_RULE_CREATED", "PlatformTaxRule", String(row.id), values); return row; }
  async updateFeeRule(id: string, values: Record<string, unknown>, actorId: string) { const row = (await this.pool.query(`UPDATE "PlatformFeeRule" SET "name"=$1,"kind"=$2,"amountMinor"=$3,"rateBasisPoints"=$4,"applicability"=$5,"startsAt"=$6,"endsAt"=$7,"priority"=$8,"active"=$9 WHERE "id"=$10 RETURNING *`, [values.name, values.kind, values.amountMinor ?? null, values.rateBasisPoints ?? null, values.applicability ?? "ALL", values.startsAt, values.endsAt ?? null, values.priority ?? 0, values.active ?? false, id])).rows[0]; if (row) await this.audit(actorId, "FEE_RULE_UPDATED", "PlatformFeeRule", id, values); return row ?? null; }
  async updateTaxRule(id: string, values: Record<string, unknown>, actorId: string) { const row = (await this.pool.query(`UPDATE "PlatformTaxRule" SET "name"=$1,"kind"=$2,"amountMinor"=$3,"rateBasisPoints"=$4,"applicability"=$5,"startsAt"=$6,"endsAt"=$7,"priority"=$8,"active"=$9 WHERE "id"=$10 RETURNING *`, [values.name, values.kind, values.amountMinor ?? null, values.rateBasisPoints ?? null, values.applicability ?? "SUBTOTAL_AFTER_DISCOUNT", values.startsAt, values.endsAt ?? null, values.priority ?? 0, values.active ?? false, id])).rows[0]; if (row) await this.audit(actorId, "TAX_RULE_UPDATED", "PlatformTaxRule", id, values); return row ?? null; }
  async activePricingRules(at: Date) {
    const [fees, taxes] = await Promise.all([this.pool.query(`SELECT * FROM "PlatformFeeRule" WHERE "active"=true AND "startsAt"<=$1 AND ("endsAt" IS NULL OR "endsAt">$1) ORDER BY "priority" ASC`, [at]), this.pool.query(`SELECT * FROM "PlatformTaxRule" WHERE "active"=true AND "startsAt"<=$1 AND ("endsAt" IS NULL OR "endsAt">$1) ORDER BY "priority" ASC`, [at])]);
    return { fees: fees.rows, taxes: taxes.rows };
  }
  async createOffer(values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(
      `INSERT INTO "PlatformOffer" ("id","title","description","discountMinor","discountPercent","startsAt","endsAt","active","published","displayPriority","bannerText","couponCode") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [randomUUID(), values.title, values.description ?? null, values.discountMinor ?? null, values.discountPercent ?? null, values.startsAt, values.endsAt, values.active ?? false, values.published ?? false, values.displayPriority ?? 0, values.bannerText ?? null, values.couponCode ?? null],
    );
    await this.audit(actorId, "PLATFORM_OFFER_CREATED", "PlatformOffer", String(result.rows[0].id), values);
    return result.rows[0];
  }
  async updateOffer(id: string, values: Record<string, unknown>, actorId: string) {
    const result = await this.pool.query(
      `UPDATE "PlatformOffer" SET "title"=COALESCE($1,"title"),"description"=COALESCE($2,"description"),"discountMinor"=COALESCE($3,"discountMinor"),"discountPercent"=COALESCE($4,"discountPercent"),"startsAt"=COALESCE($5,"startsAt"),"endsAt"=COALESCE($6,"endsAt"),"active"=COALESCE($7,"active"),"published"=COALESCE($8,"published"),"displayPriority"=COALESCE($9,"displayPriority"),"bannerText"=COALESCE($10,"bannerText"),"couponCode"=COALESCE($11,"couponCode"),"updatedAt"=NOW() WHERE "id"=$12 RETURNING *`,
      [values.title ?? null, values.description ?? null, values.discountMinor ?? null, values.discountPercent ?? null, values.startsAt ?? null, values.endsAt ?? null, values.active ?? null, values.published ?? null, values.displayPriority ?? null, values.bannerText ?? null, values.couponCode ?? null, id],
    );
    if (result.rows[0]) await this.audit(actorId, "PLATFORM_OFFER_UPDATED", "PlatformOffer", id, values);
    return result.rows[0] ?? null;
  }

  private async audit(actorId: string, eventType: string, entityType: string, entityId: string, changes: Record<string, unknown>) {
    await this.pool.query(`INSERT INTO "PlatformAuditEvent" ("id","actorUserId","eventType","entityType","entityId","changes") VALUES ($1,$2,$3,$4,$5,$6)`, [randomUUID(), actorId, eventType, entityType, entityId, JSON.stringify(changes)]);
  }
}
