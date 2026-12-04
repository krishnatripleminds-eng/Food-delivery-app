import { BadRequestException, ConflictException } from "@nestjs/common";
import { z } from "zod";
import type { DeliveryAssignmentStatus } from "./delivery.types";

export const DELIVERY_LOCATION_FRESH_MS = 45_000;
export const DELIVERY_LOCATION_MIN_UPDATE_MS = 10_000;
export const DELIVERY_LOCATION_MAX_AGE_MS = 120_000;
export const DELIVERY_LOCATION_MAX_FUTURE_MS = 30_000;

export type DeliveryLocationFreshness = "LIVE" | "STALE" | "UNAVAILABLE";

export interface DeliveryLocationInput {
  requestId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  recordedAt: Date;
}

const inputSchema = z.object({
  requestId: z.string().uuid(),
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
  accuracy: z.number().finite().nonnegative().max(10_000),
  heading: z.number().finite().min(0).max(360).nullable().optional(),
  speed: z.number().finite().nonnegative().max(150).nullable().optional(),
  recordedAt: z.iso.datetime({ offset: true }),
});

export function parseDeliveryLocation(value: unknown, now = new Date()): DeliveryLocationInput {
  const parsed = inputSchema.safeParse(value);
  if (!parsed.success) {
    throw new BadRequestException(parsed.error.issues[0]?.message ?? "Location data is invalid.");
  }
  const recordedAt = new Date(parsed.data.recordedAt);
  const age = now.getTime() - recordedAt.getTime();
  if (age > DELIVERY_LOCATION_MAX_AGE_MS) {
    throw new BadRequestException("Location update is too old.");
  }
  if (age < -DELIVERY_LOCATION_MAX_FUTURE_MS) {
    throw new BadRequestException("Location timestamp is in the future.");
  }
  return {
    ...parsed.data,
    heading: parsed.data.heading ?? null,
    speed: parsed.data.speed ?? null,
    recordedAt,
  };
}

export function assertLocationUpdateEligible(status: DeliveryAssignmentStatus) {
  if (status !== "PICKED_UP" && status !== "OUT_FOR_DELIVERY") {
    throw new ConflictException(`Location updates are not allowed while delivery is ${status}.`);
  }
}

export function locationFreshness(
  recordedAt: Date | null | undefined,
  now = new Date(),
): DeliveryLocationFreshness {
  if (!recordedAt) return "UNAVAILABLE";
  return now.getTime() - recordedAt.getTime() <= DELIVERY_LOCATION_FRESH_MS ? "LIVE" : "STALE";
}
