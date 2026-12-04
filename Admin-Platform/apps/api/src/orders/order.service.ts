import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { OrderRepository } from "./order.repository";
import type { PlaceOrderInput, RestaurantOrderStatus } from "./order.types";

const placeOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(200),
  restaurantId: z.string().trim().min(1).max(240),
  deliveryAddressId: z.string().uuid(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
        selections: z
          .array(
            z.object({
              groupId: z.string().trim().min(1).max(120),
              optionIds: z.array(z.string().trim().min(1).max(120)).max(30),
            }),
          )
          .max(10)
          .default([]),
      }),
    )
    .min(1)
    .max(50),
  couponCode: z.string().trim().max(40).nullable().optional(),
  deliveryInstructions: z.string().trim().max(250).nullable().optional(),
  paymentMethod: z.enum(["UPI", "CARD", "WALLET", "NET_BANKING", "COD"]),
});

@Injectable()
export class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async place(customerId: string, value: unknown) {
    const parsed = placeOrderSchema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message ?? "Order data is invalid.");
    }
    return this.orders.place(customerId, parsed.data as PlaceOrderInput);
  }

  listCustomer(customerId: string) {
    return this.orders.customerOrders(customerId);
  }

  async customerOrder(customerId: string, orderId: string) {
    const order = await this.orders.customerOrder(customerId, orderId);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  async cancel(customerId: string, orderId: string, value: unknown) {
    const reason = z.object({ reason: z.string().trim().min(3).max(240) }).safeParse(value);
    if (!reason.success) throw new BadRequestException("Provide a cancellation reason.");
    const order = await this.orders.cancelCustomerOrder(customerId, orderId, reason.data.reason);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  listPartner(partnerUserId: string) {
    return this.orders.partnerOrders(partnerUserId);
  }

  async partnerOrder(partnerUserId: string, orderId: string) {
    const order = await this.orders.partnerOrder(partnerUserId, orderId);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  async adminOrder(orderId: string) {
    const order = await this.orders.adminOrder(orderId);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  adminOrders(filters: { page?: number; pageSize?: number; status?: string; search?: string }) {
    return this.orders.adminOrders(filters);
  }

  async adminReassignPartner(orderId: string, adminId: string, value: unknown) {
    const parsed = z.object({
      deliveryPartnerId: z.string().uuid(),
      reason: z.string().trim().min(5).max(240),
    }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Provide a valid delivery partner and a reason of at least 5 characters.");
    const order = await this.orders.adminReassignPartner(orderId, parsed.data.deliveryPartnerId, adminId, parsed.data.reason);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  async adminOverrideEta(orderId: string, adminId: string, value: unknown) {
    const parsed = z.object({
      minMinutes: z.number().int().min(5).max(360),
      maxMinutes: z.number().int().min(5).max(420),
      reason: z.string().trim().min(5).max(240),
    }).safeParse(value);
    if (!parsed.success || (parsed.success && parsed.data.maxMinutes < parsed.data.minMinutes)) {
      throw new BadRequestException("Provide a valid ETA range (5–360 minutes) and a reason of at least 5 characters.");
    }
    const order = await this.orders.adminOverrideEta(orderId, adminId, parsed.data);
    if (!order) throw new NotFoundException("Order not found.");
    return order;
  }

  transitionPartner(partnerUserId: string, orderId: string, target: RestaurantOrderStatus) {
    return this.orders.transitionPartnerOrder(partnerUserId, orderId, target);
  }

  assignPartnerDelivery(partnerUserId: string, orderId: string, deliveryPartnerId: string) {
    return this.orders.assignPartnerDelivery(partnerUserId, orderId, deliveryPartnerId);
  }
}
