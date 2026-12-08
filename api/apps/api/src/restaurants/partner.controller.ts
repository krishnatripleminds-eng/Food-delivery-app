import { Controller, Delete, Get, Inject, Patch, Post, Scope } from "@nestjs/common";
import { REQUEST } from "@nestjs/core";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { PartnerService } from "./partner.service";
import { PartnerAuthService } from "./partner-auth.service";

interface PartnerRequest {
  headers: { authorization?: string };
  params: Record<string, string | undefined>;
  body: unknown;
}

@ApiTags("restaurant-partner")
@ApiBearerAuth()
@Controller({ path: "partner", scope: Scope.REQUEST })
export class PartnerController {
  @Inject(PartnerAuthService) private readonly auth!: PartnerAuthService;
  @Inject(PartnerService) private readonly partners!: PartnerService;
  @Inject(REQUEST) private readonly request!: PartnerRequest;

  private identity() {
    return this.auth.requirePartner(this.request.headers.authorization);
  }

  private body() {
    return (this.request.body ?? {}) as Record<string, unknown>;
  }

  private parameter(name: string) {
    const value = this.request.params[name];
    if (!value) throw new Error(`${name} is required.`);
    return value;
  }

  @Get("me")
  async me() {
    return this.partners.me(await this.identity());
  }

  @Get("restaurants")
  async restaurants() {
    return this.partners.listRestaurants(await this.identity());
  }

  @Get("categories")
  async categories() { return this.partners.categories(); }

  @Post("restaurants")
  async createRestaurant() {
    return this.partners.createRestaurant(await this.identity(), this.body());
  }

  @Get("restaurants/:restaurantId")
  async restaurant() {
    return this.partners.restaurant((await this.identity()).id, this.parameter("restaurantId"));
  }

  @Patch("restaurants/:restaurantId")
  async updateRestaurant() {
    return this.partners.updateRestaurant(
      (await this.identity()).id,
      this.parameter("restaurantId"),
      this.body(),
    );
  }

  @Post("restaurants/:restaurantId/submit")
  async submitRestaurant() {
    return this.partners.submitRestaurant(
      (await this.identity()).id,
      this.parameter("restaurantId"),
    );
  }

  @Get("restaurants/:restaurantId/menu")
  async menu() {
    return this.partners.menu((await this.identity()).id, this.parameter("restaurantId"));
  }

  @Post("restaurants/:restaurantId/menu/categories")
  async createCategory() {
    return this.partners.createCategory(
      (await this.identity()).id,
      this.parameter("restaurantId"),
      this.body(),
    );
  }

  @Post("restaurants/:restaurantId/menu/items")
  async createItem() {
    return this.partners.createItem(
      (await this.identity()).id,
      this.parameter("restaurantId"),
      this.body(),
    );
  }

  @Patch("menu/categories/:categoryId")
  async updateCategory() {
    return this.partners.updateCategory(
      (await this.identity()).id,
      this.parameter("categoryId"),
      this.body(),
    );
  }

  @Delete("menu/categories/:categoryId")
  async deleteCategory() {
    return this.partners.deleteCategory((await this.identity()).id, this.parameter("categoryId"));
  }

  @Patch("menu/items/:itemId")
  async updateItem() {
    return this.partners.updateItem(
      (await this.identity()).id,
      this.parameter("itemId"),
      this.body(),
    );
  }

  @Delete("menu/items/:itemId")
  async deleteItem() {
    return this.partners.deleteItem((await this.identity()).id, this.parameter("itemId"));
  }

  @Get("restaurants/:restaurantId/locations")
  async locations() {
    return this.partners.locations((await this.identity()).id, this.parameter("restaurantId"));
  }

  @Post("restaurants/:restaurantId/locations")
  async createLocation() {
    return this.partners.createLocation(
      (await this.identity()).id,
      this.parameter("restaurantId"),
      this.body(),
    );
  }
  @Post("restaurants/:restaurantId/onboarding")
  async submitOnboarding() {
    return this.partners.submitOnboarding(
      (await this.identity()).id,
      this.parameter("restaurantId"),
      this.body(),
    );
  }

}
