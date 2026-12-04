import { Injectable, NotFoundException } from "@nestjs/common";
import { toPublicMenu, toPublicRestaurant } from "./restaurant.mapper";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { RestaurantRepository } from "./restaurant.repository";
import { isRestaurantPubliclyVisible } from "./restaurant.visibility";

@Injectable()
export class PublicRestaurantService {
  constructor(private readonly repository: RestaurantRepository) {}

  async list() {
    if (!(await this.repository.customerDiscoveryEnabled())) return [];
    return (await this.repository.publicRestaurants())
      .filter(isRestaurantPubliclyVisible)
      .map(toPublicRestaurant);
  }

  async detail(slug: string) {
    if (!(await this.repository.customerDiscoveryEnabled())) throw new NotFoundException("Customer discovery is currently unavailable.");
    const restaurant = (await this.repository.publicRestaurants(slug))[0];
    if (!restaurant || !isRestaurantPubliclyVisible(restaurant)) {
      throw new NotFoundException("Restaurant not found.");
    }
    return toPublicRestaurant(restaurant);
  }

  async menu(slug: string) {
    await this.detail(slug);
    const menu = await this.repository.publicMenu(slug);
    return toPublicMenu(menu.categories, menu.items);
  }
}
