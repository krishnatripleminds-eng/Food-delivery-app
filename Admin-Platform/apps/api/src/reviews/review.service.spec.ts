import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import type { ReviewRepository } from "./review.repository";
import { ReviewService } from "./review.service";

function service(repository: Partial<ReviewRepository>) {
  return new ReviewService(repository as ReviewRepository);
}

describe("ReviewService", () => {
  it("rejects ratings outside the server contract", async () => {
    const reviews = service({ submit: vi.fn() });
    expect(() => reviews.submit("customer-1", "order-1", { restaurantRating: 6 })).toThrow(
      BadRequestException,
    );
  });

  it("passes only validated review data to the repository", async () => {
    const submit = vi.fn().mockResolvedValue({ id: "review-1" });
    await expect(
      service({ submit }).submit("customer-1", "order-1", {
        restaurantRating: 5,
        deliveryRating: 4,
        comment: "  Great handoff  ",
      }),
    ).resolves.toEqual({ id: "review-1" });
    expect(submit).toHaveBeenCalledWith("customer-1", "order-1", 5, 4, "Great handoff");
  });
});
