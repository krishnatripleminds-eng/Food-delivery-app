import { randomUUID } from "node:crypto";
import { Injectable } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool } from "pg";
import type { Environment } from "../config/environment";
import type { ApplicationIdentity, VerifiedPrincipal } from "./auth.types";

@Injectable()
export class UserRepository {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async upsertFromPrincipal(principal: VerifiedPrincipal): Promise<ApplicationIdentity> {
    const result = await this.pool.query(
      `INSERT INTO "User" ("id", "firebaseUid", "role", "email", "phone", "displayName", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT ("firebaseUid") DO UPDATE SET
         "role" = CASE WHEN EXCLUDED."role" = 'ADMIN' THEN 'ADMIN'::"UserRole" ELSE "User"."role" END,
         "email" = EXCLUDED."email",
         "phone" = EXCLUDED."phone",
         "displayName" = EXCLUDED."displayName",
         "updatedAt" = NOW()
       RETURNING "id", "firebaseUid", "role", "status", "email", "phone", "displayName", "foodPreference", "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"`,
      [
        randomUUID(),
        principal.firebaseUid,
        principal.platformRole ?? "CUSTOMER",
        principal.email ?? null,
        principal.phone ?? null,
        principal.displayName ?? null,
      ],
    );
    const row = result.rows[0] as Record<string, unknown>;
    return {
      id: String(row.id),
      firebaseUid: String(row.firebaseUid),
      role: row.role,
      status: row.status,
      email: row.email as string | null,
      phone: row.phone as string | null,
      displayName: row.displayName as string | null,
      foodPreference: row.foodPreference as string | null,
      foodInterests: Array.isArray(row.foodInterests) ? (row.foodInterests as string[]) : [],
      preferencesCompleted: Boolean(row.preferencesCompleted),
      createdAt: new Date(String(row.createdAt)).toISOString(),
      updatedAt: new Date(String(row.updatedAt)).toISOString(),
    } as ApplicationIdentity;
  }

  async updateDisplayName(userId: string, displayName: string | null) {
    const result = await this.pool.query(
      `UPDATE "User" SET "displayName" = $1, "updatedAt" = NOW() WHERE "id" = $2 RETURNING "id", "firebaseUid", "role", "status", "email", "phone", "displayName", "foodPreference", "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"`,
      [displayName, userId],
    );
    return this.toIdentity(result.rows[0] as Record<string, unknown>);
  }

  private toIdentity(row: Record<string, unknown>): ApplicationIdentity {
    return {
      id: String(row.id),
      firebaseUid: String(row.firebaseUid),
      role: row.role,
      status: row.status,
      email: row.email as string | null,
      phone: row.phone as string | null,
      displayName: row.displayName as string | null,
      foodPreference: row.foodPreference as string | null,
      foodInterests: Array.isArray(row.foodInterests) ? (row.foodInterests as string[]) : [],
      preferencesCompleted: Boolean(row.preferencesCompleted),
      createdAt: new Date(String(row.createdAt)).toISOString(),
      updatedAt: new Date(String(row.updatedAt)).toISOString(),
    } as ApplicationIdentity;
  }

  async updatePreferences(userId: string, foodPreference: string | null, foodInterests: string[]) {
    const result = await this.pool.query(
      `UPDATE "User" SET "foodPreference" = $1, "foodInterests" = $2, "preferencesCompleted" = true, "updatedAt" = NOW() WHERE "id" = $3 RETURNING "id", "firebaseUid", "role", "status", "email", "phone", "displayName", "foodPreference", "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"`,
      [foodPreference, foodInterests, userId],
    );
    return this.toIdentity(result.rows[0] as Record<string, unknown>);
  }

  async registerMerchantRole(userId: string) {
    const result = await this.pool.query(
      `UPDATE "User" SET "role" = 'MERCHANT', "updatedAt" = NOW()
       WHERE "id" = $1 AND "role" IN ('CUSTOMER', 'MERCHANT')
       RETURNING "id", "firebaseUid", "role", "status", "email", "phone", "displayName", "foodPreference", "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"`,
      [userId],
    );
    return result.rows[0] ? this.toIdentity(result.rows[0] as Record<string, unknown>) : null;
  }

  async registerDeliveryPartnerRole(userId: string) {
    const result = await this.pool.query(
      `UPDATE "User" SET "role" = 'DELIVERY_PARTNER', "status" = CASE WHEN "role" = 'DELIVERY_PARTNER' THEN "status" ELSE 'PENDING' END, "updatedAt" = NOW()
       WHERE "id" = $1 AND "role" IN ('CUSTOMER', 'DELIVERY_PARTNER')
       RETURNING "id", "firebaseUid", "role", "status", "email", "phone", "displayName", "foodPreference", "foodInterests", "preferencesCompleted", "createdAt", "updatedAt"`,
      [userId],
    );
    return result.rows[0] ? this.toIdentity(result.rows[0] as Record<string, unknown>) : null;
  }

  async deliveryApplication(userId: string) {
    const result = await this.pool.query(
      `SELECT a.*, u."email" FROM "DeliveryPartnerApplication" a
       JOIN "User" u ON u."id" = a."userId" WHERE a."userId" = $1`,
      [userId],
    );
    return result.rows[0] ?? null;
  }

  async submitDeliveryApplication(userId: string, input: Record<string, string>) {
    const result = await this.pool.query(
      `INSERT INTO "DeliveryPartnerApplication" ("id","userId","fullName","phone","city","vehicleType","vehicleNumber","licenceNumber","emergencyContact","bankAccountName","bankAccountNumber","bankIfsc","bankName","driverPhotoData","panCardPhotoData","vehicleNumberPhotoData","approvalStatus","submittedAt","rejectionReason","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'SUBMITTED',NOW(),NULL,NOW())
       ON CONFLICT ("userId") DO UPDATE SET
         "fullName" = EXCLUDED."fullName", "phone" = EXCLUDED."phone", "city" = EXCLUDED."city",
         "vehicleType" = EXCLUDED."vehicleType", "vehicleNumber" = EXCLUDED."vehicleNumber", "licenceNumber" = EXCLUDED."licenceNumber",
         "emergencyContact" = EXCLUDED."emergencyContact", "bankAccountName" = EXCLUDED."bankAccountName", "bankAccountNumber" = EXCLUDED."bankAccountNumber", "bankIfsc" = EXCLUDED."bankIfsc", "bankName" = EXCLUDED."bankName", "driverPhotoData" = EXCLUDED."driverPhotoData", "panCardPhotoData" = EXCLUDED."panCardPhotoData", "vehicleNumberPhotoData" = EXCLUDED."vehicleNumberPhotoData", "approvalStatus" = 'SUBMITTED', "submittedAt" = NOW(),
         "rejectionReason" = NULL, "reviewedAt" = NULL, "reviewedByUserId" = NULL, "updatedAt" = NOW()
       RETURNING *`,
      [randomUUID(), userId, input.fullName, input.phone, input.city, input.vehicleType, input.vehicleNumber, input.licenceNumber, input.emergencyContact, input.bankAccountName, input.bankAccountNumber, input.bankIfsc, input.bankName, input.driverPhotoData, input.panCardPhotoData, input.vehicleNumberPhotoData],
    );
    return result.rows[0];
  }

  async listDeliveryApplications() {
    const result = await this.pool.query(
      `SELECT a.*, u."email", u."displayName" AS "accountName", u."phone" AS "accountPhone",
              u."status" AS "accountStatus", u."createdAt" AS "accountCreatedAt"
       FROM "DeliveryPartnerApplication" a
       JOIN "User" u ON u."id" = a."userId" ORDER BY a."submittedAt" DESC NULLS LAST`,
    );
    return result.rows;
  }

  async reviewDeliveryApplication(applicationId: string, decision: "APPROVED" | "REJECTED" | "SUSPENDED", adminUserId: string, reason: string | null) {
    const result = await this.pool.query(
      `UPDATE "DeliveryPartnerApplication" a SET "approvalStatus" = $1, "reviewedAt" = NOW(), "reviewedByUserId" = $2,
       "rejectionReason" = $3, "updatedAt" = NOW()
       FROM "User" u WHERE a."id" = $4 AND u."id" = a."userId"
       RETURNING a.*, u."email"`,
      [decision, adminUserId, decision === "APPROVED" ? null : reason, applicationId],
    );
    const application = result.rows[0] as Record<string, unknown> | undefined;
    if (application) {
      await this.pool.query(
        `UPDATE "User" SET "status" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
        [decision === "APPROVED" ? "ACTIVE" : decision === "SUSPENDED" ? "SUSPENDED" : "PENDING", application.userId],
      );
    }
    return application ?? null;
  }

  async close() {
    await this.pool.end();
  }
}
