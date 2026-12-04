import { BadRequestException, Body, Controller, Get, Inject, Post, Query, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { OrderService } from "./order.service";
import { OrderAuthService } from "./order-auth.service";

interface OrderRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
}

@ApiTags("admin-orders")
@ApiBearerAuth()
@Controller({ path: "admin/orders", scope: Scope.REQUEST })
export class AdminOrderController {
  @Inject(OrderAuthService) private readonly auth!: OrderAuthService;
  @Inject(OrderService) private readonly orders!: OrderService;
  @Inject(REQUEST) private readonly request!: OrderRequest;

  private orderId() {
    const orderId = this.request.params.orderId;
    if (!orderId) throw new Error("orderId is required.");
    return orderId;
  }

  @Get(":orderId")
  async detail() {
    await this.auth.requireAdmin(this.request.headers.authorization);
    return this.orders.adminOrder(this.orderId());
  }

  @Get()
  async list(
    @Query("page") page?: string,
    @Query("pageSize") pageSize?: string,
    @Query("status") status?: string,
    @Query("search") search?: string,
  ) {
    await this.auth.requireAdmin(this.request.headers.authorization);
    const parsePositive = (value: string | undefined, fallback: number, label: string) => {
      if (value === undefined) return fallback;
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 1) throw new BadRequestException(`${label} must be a positive integer.`);
      return parsed;
    };
    return this.orders.adminOrders({
      page: parsePositive(page, 1, "page"),
      pageSize: Math.min(parsePositive(pageSize, 25, "pageSize"), 100),
      status,
      search,
    });
  }

  @Post(":orderId/reassign")
  async reassign(@Body() body: unknown) {
    const admin = await this.auth.requireAdmin(this.request.headers.authorization);
    return this.orders.adminReassignPartner(this.orderId(), admin.id, body);
  }

  @Post(":orderId/eta")
  async overrideEta(@Body() body: unknown) {
    const admin = await this.auth.requireAdmin(this.request.headers.authorization);
    return this.orders.adminOverrideEta(this.orderId(), admin.id, body);
  }
}
