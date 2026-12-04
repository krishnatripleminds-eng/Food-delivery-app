import { ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { assertDeliveryTransition, deliveryTransition } from "./delivery.domain";

describe("delivery lifecycle", () => {
  it("defines the explicit pickup-to-delivery sequence", () => {
    expect(deliveryTransition("confirm-pickup")).toMatchObject({
      from: "ASSIGNED",
      to: "PICKED_UP",
    });
    expect(deliveryTransition("start-delivery")).toMatchObject({
      from: "PICKED_UP",
      to: "OUT_FOR_DELIVERY",
    });
    expect(deliveryTransition("complete")).toMatchObject({
      from: "OUT_FOR_DELIVERY",
      to: "DELIVERED",
    });
  });

  it("rejects out-of-order fulfillment", () => {
    expect(() => assertDeliveryTransition("ASSIGNED", "complete")).toThrow(ConflictException);
    expect(() => assertDeliveryTransition("DELIVERED", "start-delivery")).toThrow(
      ConflictException,
    );
  });
});
