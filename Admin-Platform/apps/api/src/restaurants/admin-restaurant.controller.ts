import { Controller, Get, Inject, Patch, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { AdminRestaurantService } from "./admin-restaurant.service";

@ApiTags("admin-restaurants")
@ApiBearerAuth()
@Controller({ path: "admin/restaurants", scope: Scope.REQUEST })
export class AdminRestaurantController {
  @Inject(AdminRestaurantService) private readonly restaurants!: AdminRestaurantService;
  @Inject(REQUEST)
  private readonly request!: {
    headers: { authorization?: string };
    params: Record<string, string | undefined>;
    query: Record<string, string | undefined>;
    body: unknown;
  };

  @Get()
  list() {
    return this.restaurants.list(this.request.headers.authorization);
  }

  @Get("changes")
  changes() {
    return this.restaurants.changes(this.request.headers.authorization);
  }

  @Get(":restaurantId/detail")
  detail() {
    const restaurantId = this.request.params.restaurantId;
    if (!restaurantId) throw new Error("restaurantId is required.");
    return this.restaurants.detail(this.request.headers.authorization, restaurantId);
  }

  @Patch("changes/:changeId/review")
  reviewChange() {
    const changeId = this.request.params.changeId;
    if (!changeId) throw new Error("changeId is required.");
    return this.restaurants.reviewChange(
      this.request.headers.authorization,
      changeId,
      (this.request.body ?? {}) as Record<string, unknown>,
    );
  }

  @Get("overview")
  overview() {
    const query = this.request.query as { from?: string; to?: string };
    return this.restaurants.overview(this.request.headers.authorization, query.from, query.to);
  }

  @Patch(":restaurantId/approval")
  updateApproval() {
    const restaurantId = this.request.params.restaurantId;
    if (!restaurantId) throw new Error("restaurantId is required.");
    return this.restaurants.updateApproval(
      this.request.headers.authorization,
      restaurantId,
      (this.request.body ?? {}) as Record<string, unknown>,
    );
  }
}
