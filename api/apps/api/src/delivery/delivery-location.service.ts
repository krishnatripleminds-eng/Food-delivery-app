import { Injectable, NotFoundException } from "@nestjs/common";
import { parseDeliveryLocation } from "./delivery-location.domain";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { DeliveryLocationRepository } from "./delivery-location.repository";

@Injectable()
export class DeliveryLocationService {
  constructor(private readonly locations: DeliveryLocationRepository) {}

  update(deliveryPartnerId: string, assignmentId: string, value: unknown) {
    return this.locations.update(deliveryPartnerId, assignmentId, parseDeliveryLocation(value));
  }

  updatePresence(deliveryPartnerId: string, value: unknown) {
    return this.locations.updatePresence(deliveryPartnerId, parseDeliveryLocation(value));
  }

  async forDeliveryPartner(deliveryPartnerId: string, assignmentId: string) {
    const location = await this.locations.forDeliveryPartner(deliveryPartnerId, assignmentId);
    if (!location) throw new NotFoundException("Delivery assignment not found.");
    return location;
  }

  async forCustomer(customerId: string, orderId: string) {
    const location = await this.locations.forCustomer(customerId, orderId);
    if (!location) throw new NotFoundException("Order not found.");
    return location;
  }

  async forRestaurantPartner(partnerUserId: string, orderId: string) {
    const location = await this.locations.forRestaurantPartner(partnerUserId, orderId);
    if (!location) throw new NotFoundException("Order not found.");
    return location;
  }

  nearbyForRestaurant(partnerUserId: string, restaurantId: string, limit?: number, orderReference?: string) {
    return this.locations.nearbyForRestaurant(partnerUserId, restaurantId, limit, orderReference);
  }

  async merchantTracking(partnerUserId: string, orderId: string) {
    const tracking = await this.locations.merchantTracking(partnerUserId, orderId);
    if (!tracking) throw new NotFoundException("Order not found.");
    return tracking;
  }

  adminPartners(page?: number, pageSize?: number) {
    return this.locations.adminPartners(page, pageSize);
  }

  adminDeliveryFinance(date?: string) {
    return this.locations.adminDeliveryFinance(date);
  }
}
