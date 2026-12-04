import { BadRequestException, Controller, Get, Inject, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { DeliveryAuthService } from "./delivery-auth.service";
import { DeliveryLocationService } from "./delivery-location.service";

interface MonitoringRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  query: Record<string, string | undefined>;
}

function positiveInteger(value: string | undefined, fallback: number, label: string) {
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new BadRequestException(`${label} must be a positive integer.`);
  }
  return parsed;
}

@ApiTags("delivery-monitoring")
@ApiBearerAuth()
@Controller({ path: "partner", scope: Scope.REQUEST })
export class MerchantDeliveryMonitoringController {
  @Inject(DeliveryAuthService) private readonly auth!: DeliveryAuthService;
  @Inject(DeliveryLocationService) private readonly locations!: DeliveryLocationService;
  @Inject(REQUEST) private readonly request!: MonitoringRequest;

  @Get("restaurants/:restaurantId/delivery-partners")
  async nearby() {
    const merchant = await this.auth.requireMerchant(this.request.headers.authorization);
    const restaurantId = this.request.params.restaurantId;
    if (!restaurantId) throw new BadRequestException("restaurantId is required.");
    const limit = positiveInteger(this.request.query.limit, 25, "limit");
    return this.locations.nearbyForRestaurant(
      merchant.id,
      restaurantId,
      Math.min(limit, 100),
      this.request.query.orderReference,
    );
  }

  @Get("orders/:orderId/delivery-tracking")
  async tracking() {
    const merchant = await this.auth.requireMerchant(this.request.headers.authorization);
    const orderId = this.request.params.orderId;
    if (!orderId) throw new BadRequestException("orderId is required.");
    return this.locations.merchantTracking(merchant.id, orderId);
  }
}

@ApiTags("admin-delivery-monitoring")
@ApiBearerAuth()
@Controller({ path: "admin/delivery", scope: Scope.REQUEST })
export class AdminDeliveryMonitoringController {
  @Inject(DeliveryAuthService) private readonly auth!: DeliveryAuthService;
  @Inject(DeliveryLocationService) private readonly locations!: DeliveryLocationService;
  @Inject(REQUEST) private readonly request!: MonitoringRequest;

  @Get("partners")
  async partners() {
    await this.auth.requireAdmin(this.request.headers.authorization);
    const page = positiveInteger(this.request.query.page, 1, "page");
    const pageSize = positiveInteger(this.request.query.pageSize, 25, "pageSize");
    return this.locations.adminPartners(page, Math.min(pageSize, 100));
  }

  @Get("finance")
  async finance() {
    await this.auth.requireAdmin(this.request.headers.authorization);
    const date = this.request.query.date;
    if (date !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new BadRequestException("date must use YYYY-MM-DD format.");
    }
    return this.locations.adminDeliveryFinance(date);
  }
}
