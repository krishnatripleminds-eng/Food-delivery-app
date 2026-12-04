import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { OrderRepository } from "./order.repository";
import { OrderService } from "./order.service";

function repository() {
  return {
    place: vi.fn(),
    customerOrders: vi.fn(),
    customerOrder: vi.fn(),
    cancelCustomerOrder: vi.fn(),
    partnerOrders: vi.fn(),
    partnerOrder: vi.fn(),
    transitionPartnerOrder: vi.fn(),
  };
}

describe("OrderService", () => {
  it("validates and forwards authoritative order placement input", async () => {
    const repo = repository();
    repo.place.mockResolvedValue({ orderNumber: "FD-1" });
    const service = new OrderService(repo as unknown as OrderRepository);
    await expect(
      service.place("customer", {
        idempotencyKey: "checkout-key-1",
        restaurantId: "restaurant",
        deliveryAddressId: "00000000-0000-4000-8000-000000000001",
        items: [
          {
            menuItemId: "00000000-0000-4000-8000-000000000002",
            quantity: 2,
            selections: [{ groupId: "size", optionIds: ["large"] }],
          },
        ],
        paymentMethod: "COD",
      }),
    ).resolves.toEqual({ orderNumber: "FD-1" });
    expect(repo.place).toHaveBeenCalledOnce();
  });

  it("rejects invalid quantities before repository access", async () => {
    const repo = repository();
    const service = new OrderService(repo as unknown as OrderRepository);
    await expect(service.place("customer", { items: [] })).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.place).not.toHaveBeenCalled();
  });

  it("uses not-found semantics for another customer or partner order", async () => {
    const repo = repository();
    repo.customerOrder.mockResolvedValue(null);
    repo.partnerOrder.mockResolvedValue(null);
    const service = new OrderService(repo as unknown as OrderRepository);
    await expect(service.customerOrder("customer-b", "FD-A")).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(service.partnerOrder("partner-b", "FD-A")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("exposes only explicit partner lifecycle targets", async () => {
    const repo = repository();
    repo.transitionPartnerOrder.mockResolvedValue({ status: "PREPARING" });
    const service = new OrderService(repo as unknown as OrderRepository);
    await service.transitionPartner("partner", "FD-A", "PREPARING");
    expect(repo.transitionPartnerOrder).toHaveBeenCalledWith("partner", "FD-A", "PREPARING");
  });
});
