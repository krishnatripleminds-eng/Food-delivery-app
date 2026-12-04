import { Controller, Get, Inject, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiTags } from "@nestjs/swagger";
import { PublicRestaurantService } from "./public-restaurant.service";

@ApiTags("public-restaurants")
@Controller({ path: "public/restaurants", scope: Scope.REQUEST })
export class PublicRestaurantController {
  @Inject(PublicRestaurantService)
  private readonly restaurants!: PublicRestaurantService;
  @Inject(REQUEST) private readonly request!: { params: Record<string, string | undefined> };

  private slug() {
    const slug = this.request.params.slug;
    if (!slug) throw new Error("slug is required.");
    return slug;
  }

  @Get()
  list() {
    return this.restaurants.list();
  }

  @Get(":slug")
  detail() {
    return this.restaurants.detail(this.slug());
  }

  @Get(":slug/menu")
  menu() {
    return this.restaurants.menu(this.slug());
  }
}
