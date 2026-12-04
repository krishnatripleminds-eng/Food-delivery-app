import { Controller, Delete, ForbiddenException, Get, Inject, Patch, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { FirebaseTokenService } from "../auth/firebase-token.service";
import { UserRepository } from "../auth/user-repository";
import { ReviewService } from "./review.service";

interface RequestShape {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("reviews")
@ApiBearerAuth()
@Controller({ path: "orders", scope: Scope.REQUEST })
export class CustomerReviewController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: RequestShape;
  private async customerId() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE" || user.role !== "CUSTOMER")
      throw new ForbiddenException("Customer access is required.");
    return user.id;
  }
  private orderId() {
    const id = this.request.params.orderId;
    if (!id) throw new Error("orderId is required.");
    return id;
  }
  @Post(":orderId/review") submit() {
    return this.customerId().then((id) =>
      this.reviews.submit(id, this.orderId(), this.request.body),
    );
  }
  @Get(":orderId/review") get() {
    return this.customerId().then((id) => this.reviews.getCustomerReview(id, this.orderId()));
  }
}

@ApiTags("partner-reviews")
@ApiBearerAuth()
@Controller({ path: "partner/reviews", scope: Scope.REQUEST })
export class PartnerReviewController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: RequestShape;
  private async partnerId() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE" || user.role !== "MERCHANT")
      throw new ForbiddenException("Restaurant Partner access is required.");
    return user.id;
  }
  @Get() list() {
    return this.partnerId().then((id) => this.reviews.listForPartner(id));
  }
  @Patch(":reviewId/reply") reply() {
    const reviewId = this.request.params.reviewId;
    if (!reviewId) throw new Error("reviewId is required.");
    return this.partnerId().then((id) => this.reviews.replyForPartner(id, reviewId, this.request.body));
  }
}

@ApiTags("delivery-partner-reviews")
@ApiBearerAuth()
@Controller({ path: "delivery/reviews", scope: Scope.REQUEST })
export class DeliveryPartnerReviewController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: RequestShape;

  private async partnerId() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE" || user.role !== "DELIVERY_PARTNER")
      throw new ForbiddenException("Delivery Partner access is required.");
    return user.id;
  }

  @Get()
  list() {
    return this.partnerId().then((id) => this.reviews.listForDeliveryPartner(id));
  }

  @Patch(":reviewId/reply")
  reply() {
    const reviewId = this.request.params.reviewId;
    if (!reviewId) throw new Error("reviewId is required.");
    return this.partnerId().then((id) => this.reviews.replyForDeliveryPartner(id, reviewId, this.request.body));
  }
}

@ApiTags("admin-reviews")
@ApiBearerAuth()
@Controller({ path: "admin/reviews", scope: Scope.REQUEST })
export class AdminReviewController {
  @Inject(FirebaseTokenService) private readonly tokens!: FirebaseTokenService;
  @Inject(UserRepository) private readonly users!: UserRepository;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: RequestShape;
  private async adminId() {
    const principal = await this.tokens.verify(this.request.headers.authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE" || user.role !== "ADMIN") throw new ForbiddenException("Platform Admin access is required.");
    return user.id;
  }
  @Get() list() { return this.adminId().then(() => this.reviews.listForAdmin()); }
  @Patch(":reviewId/moderation") moderate() {
    const reviewId = this.request.params.reviewId;
    if (!reviewId) throw new Error("reviewId is required.");
    return this.adminId().then((id) => this.reviews.moderateByAdmin(id, reviewId, this.request.body));
  }
  @Delete(":reviewId") remove() {
    const reviewId = this.request.params.reviewId;
    if (!reviewId) throw new Error("reviewId is required.");
    return this.adminId().then(() => this.reviews.deleteByAdmin(reviewId));
  }
}
