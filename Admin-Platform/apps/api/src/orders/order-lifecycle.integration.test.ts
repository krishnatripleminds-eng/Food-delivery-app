import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { DeliveryRepository } from "../delivery/delivery.repository";
import { DeliveryLocationRepository } from "../delivery/delivery-location.repository";
import { AdminRestaurantService } from "../restaurants/admin-restaurant.service";
import { PartnerService } from "../restaurants/partner.service";
import { RestaurantRepository } from "../restaurants/restaurant.repository";
import { OrderRepository } from "./order.repository";
import { OrderService } from "./order.service";

const databaseUrl = process.env.FINANCE_TEST_DATABASE_URL;
const describeIntegration = describe.skipIf(!databaseUrl);

function configFor(url: string) {
  return { getOrThrow: () => url } as never;
}

function assertSafeDatabaseUrl(url: string) {
  const parsed = new URL(url);
  const database = parsed.pathname.replace(/^\//, "").toLowerCase();
  if (
    !["localhost", "127.0.0.1", "::1"].includes(parsed.hostname) ||
    !/(^|[-_])(test|testing|finance)([-_]|$)/.test(database)
  ) {
    throw new Error("Order lifecycle tests require a local disposable test database.");
  }
}

describeIntegration("persisted customer to merchant to delivery lifecycle", () => {
  const ids = {
    admin: randomUUID(),
    customer: randomUUID(),
    otherCustomer: randomUUID(),
    merchant: randomUUID(),
    otherMerchant: randomUUID(),
    courier: randomUUID(),
    otherCourier: randomUUID(),
    address: randomUUID(),
    restaurant: "",
    category: "",
    item: "",
    order: "",
    assignment: "",
    prefix: `order_lifecycle_${randomUUID().replaceAll("-", "").slice(0, 12)}`,
  };
  const pool = new Pool({ connectionString: databaseUrl });
  const restaurants = new RestaurantRepository(configFor(databaseUrl as string));
  const orders = new OrderRepository(configFor(databaseUrl as string));
  const orderService = new OrderService(orders);
  const deliveries = new DeliveryRepository(configFor(databaseUrl as string));
  const locations = new DeliveryLocationRepository(configFor(databaseUrl as string));
  const partner = new PartnerService(restaurants);
  const adminTokens = { verify: async () => ({ firebaseUid: `${ids.prefix}_admin` }) };
  const adminUsers = {
    upsertFromPrincipal: async () => ({ id: ids.admin, role: "ADMIN", status: "ACTIVE" }),
  };
  const admin = new AdminRestaurantService(
    adminTokens as unknown as FirebaseTokenService,
    adminUsers as unknown as UserRepository,
    restaurants,
  );

  beforeAll(async () => {
    assertSafeDatabaseUrl(databaseUrl as string);
    await pool.query(
      `INSERT INTO "User" ("id", "firebaseUid", "role", "status", "email", "updatedAt")
       VALUES
         ($1, $2, 'ADMIN', 'ACTIVE', $3, NOW()),
         ($4, $5, 'CUSTOMER', 'ACTIVE', $6, NOW()),
         ($7, $8, 'CUSTOMER', 'ACTIVE', $9, NOW()),
         ($10, $11, 'MERCHANT', 'ACTIVE', $12, NOW()),
         ($13, $14, 'MERCHANT', 'ACTIVE', $15, NOW()),
         ($16, $17, 'DELIVERY_PARTNER', 'ACTIVE', $18, NOW()),
         ($19, $20, 'DELIVERY_PARTNER', 'ACTIVE', $21, NOW())`,
      [
        ids.admin,
        `${ids.prefix}_admin`,
        `${ids.prefix}_admin@example.test`,
        ids.customer,
        `${ids.prefix}_customer`,
        `${ids.prefix}_customer@example.test`,
        ids.otherCustomer,
        `${ids.prefix}_other_customer`,
        `${ids.prefix}_other_customer@example.test`,
        ids.merchant,
        `${ids.prefix}_merchant`,
        `${ids.prefix}_merchant@example.test`,
        ids.otherMerchant,
        `${ids.prefix}_other_merchant`,
        `${ids.prefix}_other_merchant@example.test`,
        ids.courier,
        `${ids.prefix}_courier`,
        `${ids.prefix}_courier@example.test`,
        ids.otherCourier,
        `${ids.prefix}_other_courier`,
        `${ids.prefix}_other_courier@example.test`,
      ],
    );
    await pool.query(
      `INSERT INTO "Merchant" ("id", "userId", "displayName", "updatedAt")
       VALUES ($1, $2, 'Lifecycle Merchant', NOW()), ($3, $4, 'Other Merchant', NOW())`,
      [ids.merchant, ids.merchant, ids.otherMerchant, ids.otherMerchant],
    );
    await pool.query(
      `INSERT INTO "DeliveryAddress"
       ("id", "userId", "label", "recipientName", "phone", "addressLine1", "city", "state", "postalCode", "source", "isDefault", "updatedAt")
       VALUES ($1, $2, 'Home', 'Lifecycle Customer', '9999999999', '1 Test Street', 'Bengaluru', 'Karnataka', '560038', 'MANUAL', true, NOW())`,
      [ids.address, ids.customer],
    );
  });

  afterAll(async () => {
    if (ids.assignment) {
      await pool.query(`DELETE FROM "DeliveryAssignment" WHERE "id" = $1`, [ids.assignment]);
    }
    if (ids.order) await pool.query(`DELETE FROM "Order" WHERE "id" = $1`, [ids.order]);
    await pool.query(`DELETE FROM "DeliveryAddress" WHERE "id" = $1`, [ids.address]);
    if (ids.restaurant)
      await pool.query(`DELETE FROM "Restaurant" WHERE "id" = $1`, [ids.restaurant]);
    await pool.query(`DELETE FROM "Merchant" WHERE "id" IN ($1, $2)`, [
      ids.merchant,
      ids.otherMerchant,
    ]);
    await pool.query(`DELETE FROM "User" WHERE "id" IN ($1, $2, $3, $4, $5, $6, $7)`, [
      ids.admin,
      ids.customer,
      ids.otherCustomer,
      ids.merchant,
      ids.otherMerchant,
      ids.courier,
      ids.otherCourier,
    ]);
    await pool.end();
  });

  it("persists one order through checkout, merchant processing, delivery, and role read-backs", async () => {
    const created = await restaurants.createRestaurant(ids.merchant, ids.merchant, {
      businessType: "RESTAURANT",
      displayName: "Lifecycle Kitchen",
      description: "Persisted lifecycle fixture",
      slug: ids.prefix,
    });
    ids.restaurant = created.id;
    await partner.submitRestaurant(ids.merchant, ids.restaurant);
    await admin.updateApproval("Bearer admin", ids.restaurant, { approvalStatus: "UNDER_REVIEW" });
    await admin.updateApproval("Bearer admin", ids.restaurant, { approvalStatus: "APPROVED" });

    const category = await partner.createCategory(ids.merchant, ids.restaurant, { name: "Meals" });
    ids.category = category.id;
    const item = await partner.createItem(ids.merchant, ids.restaurant, {
      categoryId: ids.category,
      name: "Lifecycle Bowl",
      priceMinor: 499,
      dietaryType: "VEG",
    });
    ids.item = item.id;
    await partner.updateCategory(ids.merchant, ids.category, { publicationStatus: "PUBLISHED" });
    await partner.updateItem(ids.merchant, ids.item, { publicationStatus: "PUBLISHED" });
    await partner.updateRestaurant(ids.merchant, ids.restaurant, {
      publicationStatus: "PUBLISHED",
      operationalStatus: "OPEN",
    });
    await partner.createLocation(ids.merchant, ids.restaurant, {
      addressLine1: "1 Lifecycle Road",
      locality: "Indiranagar",
      city: "Bengaluru",
      region: "Karnataka",
      postalCode: "560038",
      countryCode: "IN",
      latitude: 12.9716,
      longitude: 77.5946,
      isPrimary: true,
    });

    const checkout = {
      idempotencyKey: `${ids.prefix}_checkout`,
      restaurantId: ids.restaurant,
      deliveryAddressId: ids.address,
      items: [{ menuItemId: ids.item, quantity: 2, selections: [] }],
      paymentMethod: "COD" as const,
      deliveryInstructions: "Leave at reception",
    };
    const placed = await orderService.place(ids.customer, checkout);
    if (!placed) throw new Error("Checkout did not return the persisted order.");
    ids.order = String(
      (await pool.query(`SELECT "id" FROM "Order" WHERE "orderNumber" = $1`, [placed.orderNumber]))
        .rows[0].id,
    );
    expect(placed.status).toBe("PLACED");
    expect(placed.paymentMethod).toBe("COD");
    expect(placed.paymentState).toBe("COD");
    expect(placed.items[0]).toMatchObject({
      quantity: 2,
      basePriceMinor: 499,
      lineTotalMinor: 998,
    });
    expect(placed.totals).toMatchObject({
      subtotalMinor: 998,
      platformFeeMinor: 2000,
      taxMinor: 50,
      finalTotalMinor: 3048,
    });
    const retry = await orderService.place(ids.customer, checkout);
    if (!retry) throw new Error("Idempotent order retry did not return the persisted order.");
    expect(retry.orderNumber).toBe(placed.orderNumber);

    await expect(
      orders.transitionPartnerOrder(ids.merchant, placed.orderNumber, "READY_FOR_PICKUP"),
    ).rejects.toThrow();
    await expect(orders.partnerOrder(ids.otherMerchant, placed.orderNumber)).resolves.toBeNull();
    await orders.transitionPartnerOrder(ids.merchant, placed.orderNumber, "ACCEPTED");
    await orders.transitionPartnerOrder(ids.merchant, placed.orderNumber, "PREPARING");
    const ready = await orders.transitionPartnerOrder(
      ids.merchant,
      placed.orderNumber,
      "READY_FOR_PICKUP",
    );
    if (!ready) throw new Error("Merchant transition did not return the persisted order.");
    expect(ready.status).toBe("READY_FOR_PICKUP");
    const assignmentRow = await pool.query(
      `SELECT "id" FROM "DeliveryAssignment" WHERE "orderId" = $1`,
      [ids.order],
    );
    ids.assignment = String(assignmentRow.rows[0].id);
    const availableForOtherCourier = await deliveries.detail(ids.otherCourier, ids.assignment);
    expect(availableForOtherCourier).toMatchObject({
      status: "AVAILABLE",
      orderStatus: "READY_FOR_PICKUP",
    });
    expect(availableForOtherCourier?.items).toEqual([]);
    await expect(
      deliveries.act(ids.courier, ids.assignment, "complete", `${ids.prefix}_too_soon`),
    ).rejects.toThrow();

    const accepted = await deliveries.act(
      ids.courier,
      ids.assignment,
      "accept",
      `${ids.prefix}_accept`,
    );
    expect(await deliveries.detail(ids.otherCourier, ids.assignment)).toBeNull();
    await expect(
      deliveries.act(ids.otherCourier, ids.assignment, "accept", `${ids.prefix}_other_accept`),
    ).rejects.toThrow();
    expect(accepted?.status).toBe("ASSIGNED");
    expect(
      (await deliveries.act(ids.courier, ids.assignment, "accept", `${ids.prefix}_accept`))?.status,
    ).toBe("ASSIGNED");
    expect(
      (await deliveries.act(ids.courier, ids.assignment, "confirm-pickup", `${ids.prefix}_pickup`))
        ?.status,
    ).toBe("PICKED_UP");
    const locationTime = new Date(Date.now() - 1_000);
    const locationRequestId = randomUUID();
    await expect(
      locations.update(ids.courier, ids.assignment, {
        requestId: locationRequestId,
        latitude: 12.9716,
        longitude: 77.5946,
        accuracy: 8,
        heading: 90,
        speed: 7,
        recordedAt: locationTime,
      }),
    ).resolves.toMatchObject({ latitude: 12.9716, longitude: 77.5946, freshness: "LIVE" });
    await expect(
      locations.update(ids.courier, ids.assignment, {
        requestId: locationRequestId,
        latitude: 12.9716,
        longitude: 77.5946,
        accuracy: 8,
        heading: 90,
        speed: 7,
        recordedAt: locationTime,
      }),
    ).resolves.toMatchObject({ latitude: 12.9716, longitude: 77.5946 });
    await expect(
      locations.update(ids.otherCourier, ids.assignment, {
        requestId: randomUUID(),
        latitude: 12.9716,
        longitude: 77.5946,
        accuracy: 8,
        heading: null,
        speed: null,
        recordedAt: new Date(),
      }),
    ).rejects.toThrow();
    await expect(
      locations.merchantTracking(ids.merchant, placed.orderNumber),
    ).resolves.toMatchObject({
      orderNumber: placed.orderNumber,
      orderStatus: "PICKED_UP",
      assignment: {
        id: ids.assignment,
        deliveryPartnerId: ids.courier,
        status: "PICKED_UP",
      },
      location: { latitude: 12.9716, longitude: 77.5946, freshness: "LIVE" },
    });
    await expect(
      locations.merchantTracking(ids.otherMerchant, placed.orderNumber),
    ).resolves.toBeNull();
    const adminTracking = await locations.adminPartners(1, 100);
    expect(adminTracking.records).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          deliveryPartnerId: ids.courier,
          activeAssignment: expect.objectContaining({ id: ids.assignment, status: "PICKED_UP" }),
          location: expect.objectContaining({ latitude: 12.9716, freshness: "LIVE" }),
        }),
      ]),
    );
    const pagedAdminTracking = await locations.adminPartners(1, 1);
    expect(pagedAdminTracking.pageSize).toBe(1);
    expect(pagedAdminTracking.total).toBeGreaterThanOrEqual(2);
    expect(pagedAdminTracking.records).toHaveLength(1);
    const secondAdminPage = await locations.adminPartners(2, 1);
    expect(secondAdminPage.page).toBe(2);
    expect(secondAdminPage.records).toHaveLength(1);
    expect(secondAdminPage.records[0]?.deliveryPartnerId).not.toBe(
      pagedAdminTracking.records[0]?.deliveryPartnerId,
    );
    const missingLocationPartner = adminTracking.records.find(
      (record) => record.deliveryPartnerId === ids.otherCourier,
    );
    expect(missingLocationPartner?.location).toEqual({
      freshness: "UNAVAILABLE",
      recordedAt: null,
    });

    await pool.query(
      `UPDATE "DeliveryLocation" SET "recordedAt" = NOW() - INTERVAL '2 minutes'
       WHERE "assignmentId" = $1`,
      [ids.assignment],
    );
    const staleAdminTracking = await locations.adminPartners(1, 100);
    expect(
      staleAdminTracking.records.find((record) => record.deliveryPartnerId === ids.courier)
        ?.location,
    ).toMatchObject({
      freshness: "STALE",
      latitude: 12.9716,
      longitude: 77.5946,
    });
    await expect(
      locations.merchantTracking(ids.merchant, placed.orderNumber),
    ).resolves.toMatchObject({
      location: { freshness: "STALE", latitude: 12.9716, longitude: 77.5946 },
    });
    await expect(
      locations.update(ids.courier, ids.assignment, {
        requestId: randomUUID(),
        latitude: 12.972,
        longitude: 77.595,
        accuracy: 8,
        heading: 90,
        speed: 7,
        recordedAt: new Date(),
      }),
    ).resolves.toMatchObject({ freshness: "LIVE", latitude: 12.972, longitude: 77.595 });
    const nearbyPartners = await locations.nearbyForRestaurant(ids.merchant, ids.restaurant, 10);
    expect(nearbyPartners).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          deliveryPartnerId: ids.courier,
          freshness: "LIVE",
          activeAssignment: expect.objectContaining({ orderNumber: placed.orderNumber }),
        }),
      ]),
    );
    await expect(
      locations.nearbyForRestaurant(ids.otherMerchant, ids.restaurant, 10),
    ).resolves.toEqual([]);
    expect(
      (await deliveries.act(ids.courier, ids.assignment, "start-delivery", `${ids.prefix}_start`))
        ?.status,
    ).toBe("OUT_FOR_DELIVERY");
    const delivered = await deliveries.act(
      ids.courier,
      ids.assignment,
      "complete",
      `${ids.prefix}_complete`,
    );
    expect(delivered?.status).toBe("DELIVERED");

    const customerRead = await orders.customerOrder(ids.customer, placed.orderNumber);
    const merchantRead = await orders.partnerOrder(ids.merchant, placed.orderNumber);
    const adminRead = await orders.adminOrder(placed.orderNumber);
    expect(customerRead).toMatchObject({ orderNumber: placed.orderNumber, status: "DELIVERED" });
    expect(merchantRead).toMatchObject({ orderNumber: placed.orderNumber, status: "DELIVERED" });
    expect(adminRead).toMatchObject({
      orderNumber: placed.orderNumber,
      orderId: ids.order,
      customerId: ids.customer,
      restaurantId: ids.restaurant,
      deliveryAssignment: {
        id: ids.assignment,
        status: "DELIVERED",
        deliveryPartnerId: ids.courier,
      },
    });
    expect(customerRead?.totals).toEqual(merchantRead?.totals);
    expect(adminRead?.paymentMethod).toBe("COD");
    expect(adminRead?.paymentState).toBe("COD");
    expect(await orders.customerOrder(ids.otherCustomer, placed.orderNumber)).toBeNull();
    const persisted = await pool.query(
      `SELECT "status", "paymentState" FROM "Order" WHERE "id" = $1`,
      [ids.order],
    );
    expect(persisted.rows[0]).toEqual({ status: "DELIVERED", paymentState: "NOT_REQUIRED" });
    expect(
      (
        await pool.query(`SELECT count(*)::int AS count FROM "Payment" WHERE "orderId" = $1`, [
          ids.order,
        ])
      ).rows[0].count,
    ).toBe(0);
  });
});
