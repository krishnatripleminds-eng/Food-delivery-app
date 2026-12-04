import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { Pool } from "pg";
import type { Environment } from "../config/environment";

export interface AddressInput {
  label: string;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  locality?: string;
  city: string;
  district?: string;
  state: string;
  postalCode: string;
  countryCode: string;
  latitude?: number;
  longitude?: number;
  googlePlaceId?: string;
  source: "CURRENT_LOCATION" | "SEARCH" | "MANUAL";
  isDefault?: boolean;
}

@Injectable()
export class AddressService {
  private readonly pool: Pool;

  constructor(config: ConfigService) {
    const environment = config as unknown as ConfigService<Environment, true>;
    this.pool = new Pool({
      connectionString: environment.getOrThrow("DATABASE_URL", { infer: true }),
    });
  }

  async list(userId: string) {
    const result = await this.pool.query(
      `SELECT * FROM "DeliveryAddress" WHERE "userId" = $1 ORDER BY "isDefault" DESC, "createdAt" DESC`,
      [userId],
    );
    return result.rows;
  }

  async create(userId: string, input: AddressInput) {
    this.validate(input);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      if (input.isDefault)
        await client.query(`UPDATE "DeliveryAddress" SET "isDefault" = false WHERE "userId" = $1`, [
          userId,
        ]);
      const result = await client.query(
        `INSERT INTO "DeliveryAddress" ("id", "userId", "label", "recipientName", "phone", "addressLine1", "addressLine2", "landmark", "locality", "city", "district", "state", "postalCode", "countryCode", "latitude", "longitude", "googlePlaceId", "source", "isDefault", "updatedAt")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,NOW()) RETURNING *`,
        [
          randomUUID(),
          userId,
          input.label,
          input.recipientName,
          input.phone,
          input.addressLine1,
          input.addressLine2 ?? null,
          input.landmark ?? null,
          input.locality ?? null,
          input.city,
          input.district ?? null,
          input.state,
          input.postalCode.replace(/\s/g, ""),
          input.countryCode.toUpperCase(),
          input.latitude ?? null,
          input.longitude ?? null,
          input.googlePlaceId ?? null,
          input.source,
          input.isDefault ?? false,
        ],
      );
      await client.query("COMMIT");
      return result.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  async update(userId: string, id: string, input: Partial<AddressInput>) {
    const existing = await this.find(userId, id);
    const merged = { ...existing, ...input } as AddressInput;
    return this.createReplacement(userId, id, merged);
  }

  async remove(userId: string, id: string) {
    const result = await this.pool.query(
      `DELETE FROM "DeliveryAddress" WHERE "id" = $1 AND "userId" = $2 RETURNING "id"`,
      [id, userId],
    );
    if (!result.rowCount) throw new NotFoundException("Address not found.");
    return { deleted: true };
  }

  async setDefault(userId: string, id: string) {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const existing = await client.query(
        `SELECT "id" FROM "DeliveryAddress" WHERE "id" = $1 AND "userId" = $2`,
        [id, userId],
      );
      if (!existing.rowCount) throw new NotFoundException("Address not found.");
      await client.query(`UPDATE "DeliveryAddress" SET "isDefault" = false WHERE "userId" = $1`, [
        userId,
      ]);
      const result = await client.query(
        `UPDATE "DeliveryAddress" SET "isDefault" = true, "updatedAt" = NOW() WHERE "id" = $1 AND "userId" = $2 RETURNING *`,
        [id, userId],
      );
      await client.query("COMMIT");
      return result.rows[0];
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async find(userId: string, id: string) {
    const result = await this.pool.query(
      `SELECT * FROM "DeliveryAddress" WHERE "id" = $1 AND "userId" = $2`,
      [id, userId],
    );
    if (!result.rowCount) throw new NotFoundException("Address not found.");
    return result.rows[0];
  }

  private async createReplacement(userId: string, id: string, input: AddressInput) {
    this.validate(input);
    await this.pool.query(
      `UPDATE "DeliveryAddress" SET "label"=$1,"recipientName"=$2,"phone"=$3,"addressLine1"=$4,"addressLine2"=$5,"landmark"=$6,"locality"=$7,"city"=$8,"district"=$9,"state"=$10,"postalCode"=$11,"countryCode"=$12,"latitude"=$13,"longitude"=$14,"googlePlaceId"=$15,"source"=$16,"updatedAt"=NOW() WHERE "id"=$17 AND "userId"=$18`,
      [
        input.label,
        input.recipientName,
        input.phone,
        input.addressLine1,
        input.addressLine2 ?? null,
        input.landmark ?? null,
        input.locality ?? null,
        input.city,
        input.district ?? null,
        input.state,
        input.postalCode.replace(/\s/g, ""),
        input.countryCode.toUpperCase(),
        input.latitude ?? null,
        input.longitude ?? null,
        input.googlePlaceId ?? null,
        input.source,
        id,
        userId,
      ],
    );
    return this.find(userId, id);
  }

  private validate(input: AddressInput) {
    if (
      !input.recipientName?.trim() ||
      !input.phone?.trim() ||
      !input.addressLine1?.trim() ||
      !input.city?.trim() ||
      !input.state?.trim() ||
      !/^\d{6}$/.test(input.postalCode.replace(/\s/g, ""))
    ) {
      throw new BadRequestException(
        "Complete the recipient, address, city, state, and six-digit postal code.",
      );
    }
    if (
      (input.latitude !== undefined && (input.latitude < -90 || input.latitude > 90)) ||
      (input.longitude !== undefined && (input.longitude < -180 || input.longitude > 180))
    )
      throw new BadRequestException("Coordinates are invalid.");
  }
}

import { randomUUID } from "node:crypto";
