import { Controller, Get, Inject, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { DeliveryLocationService } from "../delivery/delivery-location.service";
import { OrderService } from "./order.service";
import { OrderAuthService } from "./order-auth.service";

interface OrderRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("customer-orders")
@ApiBearerAuth()
@Controller({ path: "orders", scope: Scope.REQUEST })
export class CustomerOrderController {
  @Inject(OrderAuthService) private readonly auth!: OrderAuthService;
  @Inject(OrderService) private readonly orders!: OrderService;
  @Inject(DeliveryLocationService) private readonly locations!: DeliveryLocationService;
  @Inject(REQUEST) private readonly request!: OrderRequest;

  private async customerId() {
    return (await this.auth.requireCustomer(this.request.headers.authorization)).id;
  }

  private orderId() {
    const orderId = this.request.params.orderId;
    if (!orderId) throw new Error("orderId is required.");
    return orderId;
  }

  @Post()
  async place() {
    return this.orders.place(await this.customerId(), this.request.body);
  }

  @Get()
  async list() {
    return this.orders.listCustomer(await this.customerId());
  }

  @Get(":orderId")
  async detail() {
    return this.orders.customerOrder(await this.customerId(), this.orderId());
  }

  @Get(":orderId/delivery-location")
  async deliveryLocation() {
    return this.locations.forCustomer(await this.customerId(), this.orderId());
  }

  @Post(":orderId/cancel")
  async cancel() {
    return this.orders.cancel(await this.customerId(), this.orderId(), this.request.body);
  }
}
