import { BadRequestException, Controller, Get, Inject, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { DeliveryLocationService } from "../delivery/delivery-location.service";
import { OrderService } from "./order.service";
import type { RestaurantOrderStatus } from "./order.types";
import { OrderAuthService } from "./order-auth.service";
import { ReviewService } from "../reviews/review.service";

interface OrderRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("restaurant-partner-orders")
@ApiBearerAuth()
@Controller({ path: "partner/orders", scope: Scope.REQUEST })
export class PartnerOrderController {
  @Inject(OrderAuthService) private readonly auth!: OrderAuthService;
  @Inject(OrderService) private readonly orders!: OrderService;
  @Inject(DeliveryLocationService) private readonly locations!: DeliveryLocationService;
  @Inject(ReviewService) private readonly reviews!: ReviewService;
  @Inject(REQUEST) private readonly request!: OrderRequest;

  private async partnerId() {
    return (await this.auth.requirePartner(this.request.headers.authorization)).id;
  }

  private orderId() {
    const orderId = this.request.params.orderId;
    if (!orderId) throw new Error("orderId is required.");
    return orderId;
  }

  @Get()
  async list() {
    return this.orders.listPartner(await this.partnerId());
  }

  @Get(":orderId")
  async detail() {
    return this.orders.partnerOrder(await this.partnerId(), this.orderId());
  }

  @Get(":orderId/delivery-location")
  async deliveryLocation() {
    return this.locations.forRestaurantPartner(await this.partnerId(), this.orderId());
  }

  @Post(":orderId/assign-delivery")
  async assignDelivery() {
    const body = this.request.body as { deliveryPartnerId?: unknown };
    if (typeof body?.deliveryPartnerId !== "string" || !body.deliveryPartnerId.trim()) {
      throw new BadRequestException("Choose an available delivery partner.");
    }
    return this.orders.assignPartnerDelivery(
      await this.partnerId(),
      this.orderId(),
      body.deliveryPartnerId.trim(),
    );
  }

  @Post(":orderId/accept")
  accept() {
    return this.transition("ACCEPTED");
  }

  @Post(":orderId/reject")
  reject() {
    return this.transition("REJECTED");
  }

  @Post(":orderId/start-preparing")
  preparing() {
    return this.transition("PREPARING");
  }

  @Post(":orderId/mark-ready")
  ready() {
    return this.transition("READY_FOR_PICKUP");
  }

  @Get(":orderId/customer-review")
  customerReview() { return this.partnerId().then((id) => this.reviews.customerReview(id, "MERCHANT", this.orderId())); }
  @Get(":orderId/customer-profile")
  customerProfile() { return this.partnerId().then((id) => this.reviews.customerProfile(id, "MERCHANT", this.orderId())); }

  @Post(":orderId/customer-review")
  submitCustomerReview() { return this.partnerId().then((id) => this.reviews.submitCustomerReview(id, "MERCHANT", this.orderId(), this.request.body)); }

  private async transition(target: RestaurantOrderStatus) {
    return this.orders.transitionPartner(await this.partnerId(), this.orderId(), target);
  }
}
