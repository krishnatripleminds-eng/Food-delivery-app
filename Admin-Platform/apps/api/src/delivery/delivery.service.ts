import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { DeliveryRepository } from "./delivery.repository";
import type { DeliveryAction } from "./delivery.types";

const actionSchema = z.object({ idempotencyKey: z.string().trim().min(8).max(200) });

@Injectable()
export class DeliveryService {
  constructor(private readonly assignments: DeliveryRepository) {}

  available(partnerId: string) {
    return this.assignments.available(partnerId);
  }
  partnerProfile(partnerId: string) {
    return this.assignments.partnerProfile(partnerId);
  }
  setAvailability(partnerId: string, value: unknown) {
    const parsed = z.object({ isOnline: z.boolean() }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Choose whether you are online or offline.");
    return this.assignments.setAvailability(partnerId, parsed.data.isOnline);
  }
  active(partnerId: string) {
    return this.assignments.active(partnerId);
  }
  history(partnerId: string) {
    return this.assignments.history(partnerId);
  }
  notifications(partnerId: string) {
    return this.assignments.notifications(partnerId);
  }
  async detail(partnerId: string, assignmentId: string) {
    const assignment = await this.assignments.detail(partnerId, assignmentId);
    if (!assignment) throw new NotFoundException("Delivery assignment not found.");
    return assignment;
  }
  async act(partnerId: string, assignmentId: string, action: DeliveryAction, value: unknown) {
    const parsed = actionSchema.safeParse(value);
    if (!parsed.success) throw new BadRequestException("A valid idempotency key is required.");
    return await this.assignments.act(partnerId, assignmentId, action, parsed.data.idempotencyKey);
  }
}
