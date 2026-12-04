import { BadRequestException, Injectable } from "@nestjs/common";
import { z } from "zod";
// Runtime import is required for Nest dependency injection metadata.
import { ReviewRepository } from "./review.repository";

const schema = z.object({
  restaurantRating: z.number().int().min(1).max(5),
  deliveryRating: z.number().int().min(1).max(5).nullable().optional(),
  comment: z.string().trim().max(500).nullable().optional(),
  foodRatings: z.array(z.object({ menuItemId: z.string().uuid(), rating: z.number().int().min(1).max(5), comment: z.string().trim().max(300).nullable().optional() })).max(50).optional(),
});

@Injectable()
export class ReviewService {
  constructor(private readonly reviews: ReviewRepository) {}
  submit(customerId: string, orderId: string, value: unknown) {
    const parsed = schema.safeParse(value);
    if (!parsed.success)
      throw new BadRequestException("Provide a restaurant rating and valid review details.");
    const args = [customerId, orderId, parsed.data.restaurantRating, parsed.data.deliveryRating ?? null, parsed.data.comment?.trim() || null] as const;
    return parsed.data.foodRatings ? this.reviews.submit(...args, parsed.data.foodRatings) : this.reviews.submit(...args);
  }
  getCustomerReview(customerId: string, orderId: string) {
    return this.reviews.byCustomer(customerId, orderId);
  }
  listForPartner(partnerId: string) {
    return this.reviews.forPartner(partnerId);
  }
  replyForPartner(partnerId: string, reviewId: string, value: unknown) {
    const parsed = z.object({ reply: z.string().trim().min(1).max(500) }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Write a reply before saving.");
    return this.reviews.replyForPartner(partnerId, reviewId, parsed.data.reply);
  }
  listForDeliveryPartner(partnerId: string) {
    return this.reviews.forDeliveryPartner(partnerId);
  }
  replyForDeliveryPartner(partnerId: string, reviewId: string, value: unknown) {
    const parsed = z.object({ reply: z.string().trim().min(1).max(500) }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Write a reply before saving.");
    return this.reviews.replyForDeliveryPartner(partnerId, reviewId, parsed.data.reply);
  }
  listForAdmin() { return this.reviews.listForAdmin(); }
  moderateByAdmin(adminId: string, reviewId: string, value: unknown) {
    const parsed = z.object({ status: z.enum(["VISIBLE", "HIDDEN"]), reason: z.string().trim().max(500).nullable().optional() }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Choose a valid review visibility status.");
    if (parsed.data.status === "HIDDEN" && !parsed.data.reason?.trim()) throw new BadRequestException("Add a reason before hiding a review.");
    return this.reviews.moderateByAdmin(adminId, reviewId, parsed.data.status, parsed.data.reason?.trim() || null);
  }
  deleteByAdmin(reviewId: string) { return this.reviews.deleteByAdmin(reviewId); }
  submitCustomerReview(authorId: string, role: "MERCHANT" | "DELIVERY_PARTNER", orderId: string, value: unknown) {
    const parsed = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(500).nullable().optional() }).safeParse(value);
    if (!parsed.success) throw new BadRequestException("Provide a customer rating from 1 to 5.");
    return this.reviews.submitCustomerReview(authorId, role, orderId, parsed.data.rating, parsed.data.comment?.trim() || null);
  }
  customerReview(authorId: string, role: "MERCHANT" | "DELIVERY_PARTNER", orderId: string) {
    return this.reviews.customerReviewForOrder(authorId, role, orderId);
  }
  customerProfile(authorId: string, role: "MERCHANT" | "DELIVERY_PARTNER", orderId: string) {
    return this.reviews.customerProfileForOrder(authorId, role, orderId);
  }
}
