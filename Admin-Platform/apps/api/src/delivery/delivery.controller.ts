import { Controller, Get, Inject, Patch, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { ReviewService } from "../reviews/review.service";
import { DeliveryService } from "./delivery.service";
import type { DeliveryAction } from "./delivery.types";
import { DeliveryAuthService } from "./delivery-auth.service";
import { DeliveryLocationService } from "./delivery-location.service";

interface DeliveryRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("delivery-partner")
@ApiBearerAuth()
@Controller({ path: "delivery", scope: Scope.REQUEST })
export class DeliveryController {
  @Inject(DeliveryAuthService) private readonly auth!: DeliveryAuthService;
  @Inject(DeliveryService) private readonly delivery!: DeliveryService;
  @Inject(DeliveryLocationService) private readonly locations!: DeliveryLocationService;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: DeliveryRequest;

  private async partnerId() {
    return (await this.auth.requireDeliveryPartner(this.request.headers.authorization)).id;
  }
  private assignmentId() {
    const id = this.request.params.assignmentId;
    if (!id) throw new Error("assignmentId is required.");
    return id;
  }
  @Get("profile")
  async profile() {
    const partner = await this.auth.requireDeliveryPartner(this.request.headers.authorization);
    const application = await this.delivery.partnerProfile(partner.id);
    return {
      id: partner.id,
      email: partner.email,
      displayName: partner.displayName,
      role: partner.role,
      status: partner.status,
      ...application,
    };
  }
  @Patch("availability")
  async availability() {
    return this.delivery.setAvailability(await this.partnerId(), this.request.body);
  }
  @Post("availability/location")
  async updatePresence() {
    return this.locations.updatePresence(await this.partnerId(), this.request.body);
  }
  @Get("requests")
  async requests() {
    return this.delivery.available(await this.partnerId());
  }
  @Get("assignments/active")
  async active() {
    return this.delivery.active(await this.partnerId());
  }
  @Get("assignments/history")
  async history() {
    return this.delivery.history(await this.partnerId());
  }
  @Get("notifications")
  async notifications() {
    return this.delivery.notifications(await this.partnerId());
  }
  @Get("assignments/:assignmentId")
  async detail() {
    return this.delivery.detail(await this.partnerId(), this.assignmentId());
  }
  @Get("assignments/:assignmentId/location")
  async location() {
    return this.locations.forDeliveryPartner(await this.partnerId(), this.assignmentId());
  }
  @Get("assignments/:assignmentId/customer-review")
  customerReview() {
    return this.partnerId().then((id) =>
      this.reviews.customerReview(id, "DELIVERY_PARTNER", this.assignmentId()),
    );
  }
  @Get("assignments/:assignmentId/customer-profile")
  customerProfile() {
    return this.partnerId().then((id) =>
      this.reviews.customerProfile(id, "DELIVERY_PARTNER", this.assignmentId()),
    );
  }
  @Post("assignments/:assignmentId/customer-review")
  submitCustomerReview() {
    return this.partnerId().then((id) =>
      this.reviews.submitCustomerReview(
        id,
        "DELIVERY_PARTNER",
        this.assignmentId(),
        this.request.body,
      ),
    );
  }
  @Post("assignments/:assignmentId/location")
  async updateLocation() {
    return this.locations.update(await this.partnerId(), this.assignmentId(), this.request.body);
  }
  @Post("assignments/:assignmentId/accept")
  accept() {
    return this.act("accept");
  }
  @Post("assignments/:assignmentId/reject")
  reject() {
    return this.act("reject");
  }
  @Post("assignments/:assignmentId/confirm-pickup")
  pickup() {
    return this.act("confirm-pickup");
  }
  @Post("assignments/:assignmentId/start-delivery")
  startDelivery() {
    return this.act("start-delivery");
  }
  @Post("assignments/:assignmentId/complete")
  complete() {
    return this.act("complete");
  }
  private async act(action: DeliveryAction) {
    return this.delivery.act(
      await this.partnerId(),
      this.assignmentId(),
      action,
      this.request.body,
    );
  }
}
