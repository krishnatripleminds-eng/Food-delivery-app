import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { DeliveryRepository } from "./delivery.repository";
import { DeliveryService } from "./delivery.service";

function repository() {
  return {
    available: vi.fn(),
    active: vi.fn(),
    history: vi.fn(),
    detail: vi.fn(),
    act: vi.fn(),
  };
}

describe("DeliveryService", () => {
  it("requires an idempotency key for delivery mutations", async () => {
    const repo = repository();
    const service = new DeliveryService(repo as unknown as DeliveryRepository);
    await expect(service.act("partner", "assignment", "accept", {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repo.act).not.toHaveBeenCalled();
  });

  it("forwards a validated delivery action", async () => {
    const repo = repository();
    repo.act.mockResolvedValue({ status: "ASSIGNED" });
    const service = new DeliveryService(repo as unknown as DeliveryRepository);
    await expect(
      service.act("partner", "assignment", "accept", { idempotencyKey: "accept-key-1" }),
    ).resolves.toEqual({ status: "ASSIGNED" });
    expect(repo.act).toHaveBeenCalledWith("partner", "assignment", "accept", "accept-key-1");
  });

  it("hides unavailable or foreign assignment details with not-found semantics", async () => {
    const repo = repository();
    repo.detail.mockResolvedValue(null);
    const service = new DeliveryService(repo as unknown as DeliveryRepository);
    await expect(service.detail("partner-b", "assignment-a")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
