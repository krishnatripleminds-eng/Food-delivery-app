import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { FirebaseTokenService } from "../auth/firebase-token.service";
import type { UserRepository } from "../auth/user-repository";
import { AdminRestaurantService } from "./admin-restaurant.service";
import { PartnerService } from "./partner.service";
import { PublicRestaurantService } from "./public-restaurant.service";
import { RestaurantRepository } from "./restaurant.repository";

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
    throw new Error("Cross-role integration tests require a local test database.");
  }
}

describeIntegration("persisted customer, partner, and admin lifecycle", () => {
  const pool = new Pool({ connectionString: databaseUrl });
  const repository = new RestaurantRepository(configFor(databaseUrl as string));
  const partner = new PartnerService(repository);
  const publicRestaurants = new PublicRestaurantService(repository);
  const adminTokens = { verify: async () => ({ firebaseUid: "cross-role-admin" }) };
  const adminUsers = {
    upsertFromPrincipal: async () => ({ id: ids.admin, role: "ADMIN", status: "ACTIVE" }),
  };
  const admin = new AdminRestaurantService(
    adminTokens as unknown as FirebaseTokenService,
    adminUsers as unknown as UserRepository,
    repository,
  );
  const ids: {
    admin: string;
    merchant: string;
    otherMerchant: string;
    restaurant: string;
    otherRestaurant: string;
    menu: string;
    category: string;
    item: string;
    prefix: string;
  } = {
    admin: randomUUID(),
    merchant: randomUUID(),
    otherMerchant: randomUUID(),
    restaurant: randomUUID(),
    otherRestaurant: randomUUID(),
    menu: randomUUID(),
    category: randomUUID(),
    item: randomUUID(),
    prefix: `cross_role_${randomUUID().replaceAll("-", "").slice(0, 12)}`,
  };

  beforeAll(async () => {
    assertSafeDatabaseUrl(databaseUrl as string);
    await pool.query(
      `INSERT INTO "User" ("id", "firebaseUid", "role", "status", "email", "updatedAt")
       VALUES ($1, $2, 'ADMIN', 'ACTIVE', $3, NOW()),
              ($4, $5, 'MERCHANT', 'ACTIVE', $6, NOW()),
              ($7, $8, 'MERCHANT', 'ACTIVE', $9, NOW())`,
      [
        ids.admin,
        `${ids.prefix}_admin`,
        `${ids.prefix}_admin@example.test`,
        ids.merchant,
        `${ids.prefix}_merchant`,
        `${ids.prefix}_merchant@example.test`,
        ids.otherMerchant,
        `${ids.prefix}_other`,
        `${ids.prefix}_other@example.test`,
      ],
    );
    await pool.query(
      `INSERT INTO "Merchant" ("id", "userId", "displayName", "updatedAt")
       VALUES ($1, $2, 'Cross Role Merchant', NOW()), ($3, $4, 'Other Merchant', NOW())`,
      [ids.merchant, ids.merchant, ids.otherMerchant, ids.otherMerchant],
    );
  });

  afterAll(async () => {
    await pool.query(`DELETE FROM "Restaurant" WHERE "id" IN ($1, $2)`, [
      ids.restaurant,
      ids.otherRestaurant,
    ]);
    await pool.query(`DELETE FROM "Merchant" WHERE "id" IN ($1, $2)`, [
      ids.merchant,
      ids.otherMerchant,
    ]);
    await pool.query(`DELETE FROM "User" WHERE "id" IN ($1, $2, $3)`, [
      ids.admin,
      ids.merchant,
      ids.otherMerchant,
    ]);
    await pool.end();
  });

  it("persists submission, admin review, approval, publication, and public menu visibility", async () => {
    const created = await repository.createRestaurant(ids.merchant, ids.merchant, {
      businessType: "RESTAURANT",
      displayName: "Cross Role Kitchen",
      description: null,
      slug: ids.prefix,
    });
    ids.restaurant = created.id;

    await partner.submitRestaurant(ids.merchant, ids.restaurant);
    await expect(publicRestaurants.detail(ids.prefix)).rejects.toThrow("Restaurant not found.");
    await expect(admin.list("Bearer admin")).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ id: ids.restaurant, approvalStatus: "SUBMITTED" })]),
    );
    await expect(
      admin.updateApproval("Bearer admin", ids.restaurant, { approvalStatus: "UNDER_REVIEW" }),
    ).resolves.toMatchObject({ approvalStatus: "UNDER_REVIEW" });
    await expect(
      admin.updateApproval("Bearer admin", ids.restaurant, { approvalStatus: "APPROVED" }),
    ).resolves.toMatchObject({ approvalStatus: "APPROVED" });

    const category = await partner.createCategory(ids.merchant, ids.restaurant, {
      name: "Popular",
    });
    const item = await partner.createItem(ids.merchant, ids.restaurant, {
      categoryId: category.id,
      name: "Test meal",
      priceMinor: 499,
      dietaryType: "VEG",
    });
    await partner.updateCategory(ids.merchant, category.id, { publicationStatus: "PUBLISHED" });
    await partner.updateItem(ids.merchant, item.id, { publicationStatus: "PUBLISHED" });
    await partner.updateRestaurant(ids.merchant, ids.restaurant, {
      publicationStatus: "PUBLISHED",
      operationalStatus: "OPEN",
    });

    const persisted = await pool.query(
      `SELECT "approvalStatus", "publicationStatus", "operationalStatus" FROM "Restaurant" WHERE "id" = $1`,
      [ids.restaurant],
    );
    expect(persisted.rows[0]).toEqual({
      approvalStatus: "APPROVED",
      publicationStatus: "PUBLISHED",
      operationalStatus: "OPEN",
    });

    const visible = await publicRestaurants.detail(ids.prefix);
    const menu = await publicRestaurants.menu(ids.prefix);
    expect(visible.id).toBe(ids.restaurant);
    expect(visible).not.toHaveProperty("ownerUserId");
    expect(menu.categories.flatMap((category) => category.items)).toEqual(
      expect.arrayContaining([expect.objectContaining({ id: item.id })]),
    );
  });

  it("keeps merchant ownership isolated", async () => {
    await expect(partner.restaurant(ids.otherMerchant, ids.restaurant)).rejects.toThrow(
      "Restaurant not found.",
    );
  });
});
