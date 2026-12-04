import { randomUUID } from "node:crypto";
import { ConflictException, NotFoundException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool } from "pg";

type Row = Record<string, unknown>;

function serialize(row: Row) {
  return {
    id: String(row.id),
    orderNumber: String(row.orderNumber),
    restaurantId: String(row.restaurantId),
    restaurantName: String(row.restaurantName),
    restaurantRating: Number(row.restaurantRating),
    deliveryPartnerId: row.deliveryPartnerId ? String(row.deliveryPartnerId) : undefined,
    deliveryPartnerName: row.deliveryPartnerName ? String(row.deliveryPartnerName) : undefined,
    deliveryRating: row.deliveryRating == null ? undefined : Number(row.deliveryRating),
    comment: String(row.comment ?? ""),
    partnerReply: row.partnerReply == null ? null : String(row.partnerReply),
    partnerReplyAt: row.partnerReplyAt ? new Date(String(row.partnerReplyAt)).toISOString() : null,
    moderationStatus: String(row.moderationStatus ?? "VISIBLE"),
    moderationReason: row.moderationReason == null ? null : String(row.moderationReason),
    moderatedAt: row.moderatedAt ? new Date(String(row.moderatedAt)).toISOString() : null,
    createdAt: new Date(String(row.createdAt)).toISOString(),
  };
}

export class ReviewRepository {
  private readonly pool: Pool;
  constructor(config: ConfigService) {
    this.pool = new Pool({ connectionString: config.getOrThrow<string>("DATABASE_URL") });
  }

  async submit(
    customerId: string,
    orderReference: string,
    restaurantRating: number,
    deliveryRating: number | null,
    comment: string | null,
    foodRatings: Array<{ menuItemId: string; rating: number; comment?: string | null }> = [],
  ) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `SELECT o."id", o."orderNumber", o."status", o."restaurantId", r."displayName" AS "restaurantName",
                a."deliveryPartnerId", u."displayName" AS "deliveryPartnerName"
         FROM "Order" o JOIN "Restaurant" r ON r."id" = o."restaurantId"
         LEFT JOIN "DeliveryAssignment" a ON a."orderId" = o."id"
         LEFT JOIN "User" u ON u."id" = a."deliveryPartnerId"
         WHERE o."customerId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)
         FOR SHARE OF o`,
        [customerId, orderReference],
      );
      const order = result.rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Order not found.");
      if (order.status !== "DELIVERED")
        throw new ConflictException("Reviews are available after delivery is completed.");
      const id = randomUUID();
      await client.query(
        `INSERT INTO "OrderReview" ("id", "orderId", "customerId", "restaurantId", "deliveryPartnerId", "restaurantRating", "deliveryRating", "comment", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
        [
          id,
          order.id,
          customerId,
          order.restaurantId,
          order.deliveryPartnerId ?? null,
          restaurantRating,
          deliveryRating,
          comment,
        ],
      );
      if (foodRatings.length) {
        const itemRows = await client.query(`SELECT "id", "menuItemId", "nameSnapshot" FROM "OrderItem" WHERE "orderId"=$1 AND "menuItemId" = ANY($2::uuid[])`, [order.id, foodRatings.map((item) => item.menuItemId)]);
        const byMenuItem = new Map(itemRows.rows.map((item) => [String(item.menuItemId), item]));
        for (const food of foodRatings) {
          const item = byMenuItem.get(food.menuItemId);
          if (!item) continue;
          await client.query(`INSERT INTO "OrderItemReview" ("id","orderId","orderItemId","customerId","menuItemId","itemName","rating","comment","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`, [randomUUID(), order.id, item.id, customerId, food.menuItemId, item.nameSnapshot, food.rating, food.comment?.trim() || null]);
        }
      }
      await client.query("COMMIT");
      return serialize({
        ...order,
        id,
        restaurantRating,
        deliveryRating,
        comment,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505")
        throw new ConflictException("This order has already been reviewed.");
      throw error;
    } finally {
      client.release();
    }
  }

  async byCustomer(customerId: string, orderReference: string) {
    const result = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv JOIN "Order" o ON o."id" = rv."orderId" JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId"
       WHERE rv."customerId" = $1 AND rv."moderationStatus" = 'VISIBLE' AND (o."orderNumber" = $2 OR o."id"::text = $2)`,
      [customerId, orderReference],
    );
    return result.rows[0] ? serialize(result.rows[0] as Row) : null;
  }

  async forPartner(partnerId: string) {
    const result = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv JOIN "Order" o ON o."id" = rv."orderId" JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       JOIN "Merchant" m ON m."id" = r."merchantId" LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId"
       WHERE m."userId" = $1 AND rv."moderationStatus" = 'VISIBLE' ORDER BY rv."createdAt" DESC`,
      [partnerId],
    );
    return result.rows.map((row) => serialize(row as Row));
  }

  async forDeliveryPartner(partnerId: string) {
    const result = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv
       JOIN "Order" o ON o."id" = rv."orderId"
       JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId"
       WHERE rv."deliveryPartnerId" = $1 AND rv."moderationStatus" = 'VISIBLE'
       ORDER BY rv."createdAt" DESC`,
      [partnerId],
    );
    return result.rows.map((row) => serialize(row as Row));
  }

  async replyForPartner(partnerId: string, reviewId: string, reply: string) {
    const result = await this.pool.query(
      `UPDATE "OrderReview" rv SET "partnerReply" = $1, "partnerReplyAt" = NOW(), "updatedAt" = NOW()
       FROM "Restaurant" r JOIN "Merchant" m ON m."id" = r."merchantId"
       WHERE rv."id" = $2 AND rv."restaurantId" = r."id" AND m."userId" = $3
       RETURNING rv.*`,
      [reply, reviewId, partnerId],
    );
    if (!result.rows[0]) throw new NotFoundException("Review not found for this restaurant.");
    const review = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv JOIN "Order" o ON o."id" = rv."orderId" JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId" WHERE rv."id" = $1`,
      [reviewId],
    );
    return serialize(review.rows[0] as Row);
  }

  async replyForDeliveryPartner(partnerId: string, reviewId: string, reply: string) {
    const result = await this.pool.query(
      `UPDATE "OrderReview" rv
       SET "partnerReply" = $1, "partnerReplyAt" = NOW(), "updatedAt" = NOW()
       WHERE rv."id" = $2 AND rv."deliveryPartnerId" = $3 AND rv."moderationStatus" = 'VISIBLE'
       RETURNING rv.*`,
      [reply, reviewId, partnerId],
    );
    if (!result.rows[0]) throw new NotFoundException("Review not found for this delivery partner.");
    const review = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv
       JOIN "Order" o ON o."id" = rv."orderId"
       JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId"
       WHERE rv."id" = $1`,
      [reviewId],
    );
    return serialize(review.rows[0] as Row);
  }

  async listForAdmin() {
    const result = await this.pool.query(
      `SELECT rv.*, o."orderNumber", r."displayName" AS "restaurantName",
              c."displayName" AS "customerName", u."displayName" AS "deliveryPartnerName"
       FROM "OrderReview" rv
       JOIN "Order" o ON o."id" = rv."orderId"
       JOIN "Restaurant" r ON r."id" = rv."restaurantId"
       JOIN "User" c ON c."id" = rv."customerId"
       LEFT JOIN "User" u ON u."id" = rv."deliveryPartnerId"
       ORDER BY rv."createdAt" DESC LIMIT 200`,
    );
    return result.rows.map((row) => ({ ...serialize(row as Row), customerName: String((row as Row).customerName ?? "Customer") }));
  }

  async moderateByAdmin(adminId: string, reviewId: string, status: "VISIBLE" | "HIDDEN", reason: string | null) {
    const result = await this.pool.query(
      `UPDATE "OrderReview" SET "moderationStatus" = $1, "moderationReason" = $2,
       "moderatedBy" = $3, "moderatedAt" = NOW(), "updatedAt" = NOW()
       WHERE "id" = $4 RETURNING *`,
      [status, reason, adminId, reviewId],
    );
    if (!result.rows[0]) throw new NotFoundException("Review not found.");
    return { id: String(reviewId), moderationStatus: status, moderationReason: reason, moderatedAt: new Date().toISOString() };
  }

  async deleteByAdmin(reviewId: string) {
    const result = await this.pool.query(`DELETE FROM "OrderReview" WHERE "id" = $1 RETURNING "id"`, [reviewId]);
    if (!result.rows[0]) throw new NotFoundException("Review not found.");
    return { id: String(reviewId), deleted: true };
  }

  async submitCustomerReview(authorUserId: string, authorRole: "MERCHANT" | "DELIVERY_PARTNER", orderReference: string, rating: number, comment: string | null) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const params = authorRole === "MERCHANT"
        ? [authorUserId, orderReference]
        : [authorUserId, orderReference];
      const query = authorRole === "MERCHANT"
        ? `SELECT o."id", o."customerId" FROM "Order" o JOIN "Restaurant" r ON r."id"=o."restaurantId" JOIN "Merchant" m ON m."id"=r."merchantId" WHERE m."userId"=$1 AND (o."orderNumber"=$2 OR o."id"::text=$2) AND o."status"='DELIVERED' FOR SHARE OF o`
        : `SELECT o."id", o."customerId" FROM "Order" o JOIN "DeliveryAssignment" a ON a."orderId"=o."id" WHERE a."deliveryPartnerId"=$1 AND (a."id"::text=$2 OR o."orderNumber"=$2 OR o."id"::text=$2) AND o."status"='DELIVERED' FOR SHARE OF o`;
      const order = (await client.query(query, params)).rows[0] as Row | undefined;
      if (!order) throw new NotFoundException("Completed order not found for this account.");
      const id = randomUUID();
      const result = await client.query(
        `INSERT INTO "OrderPartyReview" ("id","orderId","authorUserId","subjectUserId","authorRole","rating","comment","updatedAt") VALUES ($1,$2,$3,$4,$5,$6,$7,NOW()) RETURNING *`,
        [id, order.id, authorUserId, order.customerId, authorRole, rating, comment],
      );
      await client.query("COMMIT");
      return { id, orderId: String(order.id), rating, comment, authorRole, createdAt: new Date().toISOString() };
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") throw new ConflictException("You have already reviewed this customer for this order.");
      throw error;
    } finally { client.release(); }
  }

  async customerReviewForOrder(authorUserId: string, authorRole: "MERCHANT" | "DELIVERY_PARTNER", orderReference: string) {
    const result = await this.pool.query(
      `SELECT pr.* FROM "OrderPartyReview" pr JOIN "Order" o ON o."id"=pr."orderId" WHERE pr."authorUserId"=$1 AND pr."authorRole"=$2 AND (o."orderNumber"=$3 OR o."id"::text=$3 OR pr."orderId"::text=$3)`,
      [authorUserId, authorRole, orderReference],
    );
    return result.rows[0] ? result.rows[0] : null;
  }

  async customerProfileForOrder(actorUserId: string, actorRole: "MERCHANT" | "DELIVERY_PARTNER", orderReference: string) {
    const ownership = actorRole === "MERCHANT"
      ? `JOIN "Restaurant" r ON r."id" = o."restaurantId" JOIN "Merchant" m ON m."id" = r."merchantId" WHERE m."userId" = $1 AND (o."orderNumber" = $2 OR o."id"::text = $2)`
      : `JOIN "DeliveryAssignment" a ON a."orderId" = o."id" WHERE a."deliveryPartnerId" = $1 AND (a."id"::text = $2 OR o."orderNumber" = $2 OR o."id"::text = $2)`;
    const order = await this.pool.query(`SELECT o."customerId", u."displayName", u."status", u."createdAt" FROM "Order" o JOIN "User" u ON u."id" = o."customerId" ${ownership} LIMIT 1`, [actorUserId, orderReference]);
    const customer = order.rows[0] as Row | undefined;
    if (!customer) throw new NotFoundException("Order or customer not found for this account.");
    const reviews = await this.pool.query(`SELECT "rating", "comment", "authorRole", "createdAt" FROM "OrderPartyReview" WHERE "subjectUserId" = $1 ORDER BY "createdAt" DESC LIMIT 20`, [customer.customerId]);
    const rows = reviews.rows as Row[];
    return {
      id: String(customer.customerId),
      displayName: String(customer.displayName ?? "Customer"),
      status: String(customer.status),
      memberSince: new Date(String(customer.createdAt)).toISOString(),
      reviewCount: rows.length,
      averageRating: rows.length ? Math.round(rows.reduce((sum, row) => sum + Number(row.rating), 0) / rows.length * 10) / 10 : null,
      reviews: rows.map((row) => ({ rating: Number(row.rating), comment: row.comment == null ? null : String(row.comment), authorRole: String(row.authorRole), createdAt: new Date(String(row.createdAt)).toISOString() })),
    };
  }
}
