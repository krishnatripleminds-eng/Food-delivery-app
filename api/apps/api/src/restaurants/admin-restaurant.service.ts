import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { FirebaseTokenService } from "../auth/firebase-token.service";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { UserRepository } from "../auth/user-repository";
import { toPartnerRestaurant } from "./restaurant.mapper";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { RestaurantRepository } from "./restaurant.repository";

const adminApprovalStates = new Set(["UNDER_REVIEW", "APPROVED", "REJECTED", "SUSPENDED"]);

@Injectable()
export class AdminRestaurantService {
  constructor(
    private readonly tokens: FirebaseTokenService,
    private readonly users: UserRepository,
    private readonly restaurants: RestaurantRepository,
  ) {}

  private async requireAdmin(authorization: string | undefined) {
    const principal = await this.tokens.verify(authorization);
    const user = await this.users.upsertFromPrincipal(principal);
    if (user.status !== "ACTIVE") throw new UnauthorizedException("This account is not active.");
    if (user.role !== "ADMIN") throw new ForbiddenException("Platform Admin access is required.");
    return user;
  }

  async list(authorization: string | undefined) {
    await this.requireAdmin(authorization);
    return (await this.restaurants.listRestaurantsForAdmin()).map(toPartnerRestaurant);
  }

  async detail(authorization: string | undefined, restaurantId: string) {
    await this.requireAdmin(authorization);
    const detail = await this.restaurants.adminRestaurantDetail(restaurantId);
    if (!detail) throw new NotFoundException("Restaurant not found.");
    const onboardingApplication = await this.restaurants.latestOnboardingApplication(restaurantId);
    return {
      restaurant: toPartnerRestaurant(detail.restaurant),
            account: detail.account,
      locations: detail.locations,
      onboardingApplication,
      menu: {
        categories: detail.categories.map((category) => ({
          id: category.id,
          name: category.name,
          description: category.description,
          displayOrder: category.displayOrder,
          publicationStatus: category.publicationStatus,
          items: detail.items.filter((item) => item.categoryId === category.id).map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            imageUrl: item.imageUrl,
            priceMinor: item.priceMinor,
            currency: item.currency,
            dietaryType: item.dietaryType,
            customizationOptions: item.customizationOptions,
            availability: item.availability,
            publicationStatus: item.publicationStatus,
            displayOrder: item.displayOrder,
          })),
        })),
      },
    };
  }

  async changes(authorization: string | undefined) {
    await this.requireAdmin(authorization);
    return this.restaurants.listPartnerChangesForAdmin();
  }

  async reviewChange(
    authorization: string | undefined,
    changeId: string,
    body: Record<string, unknown>,
  ) {
    const admin = await this.requireAdmin(authorization);
    const reviewStatus = body.reviewStatus;
    if (reviewStatus !== "APPROVED" && reviewStatus !== "REJECTED") {
      throw new BadRequestException("Choose APPROVED or REJECTED.");
    }
    const reviewReason = typeof body.reviewReason === "string" ? body.reviewReason.trim() : "";
    if (reviewStatus === "REJECTED" && !reviewReason) {
      throw new BadRequestException("A reason is required when rejecting a restaurant change.");
    }
    const updated = await this.restaurants.reviewPartnerChangeAsAdmin(
      admin.id,
      changeId,
      reviewStatus,
      reviewReason || undefined,
    );
    if (!updated) throw new NotFoundException("Restaurant change not found.");
    return updated;
  }

  async overview(
    authorization: string | undefined,
    fromInput: string | undefined,
    toInput: string | undefined,
  ) {
    await this.requireAdmin(authorization);
    const now = new Date();
    const defaultFrom = new Date(now);
    defaultFrom.setUTCHours(0, 0, 0, 0);
    const from = this.parseDate(fromInput, defaultFrom, "from");
    const to = this.parseDate(toInput, now, "to");
    if (from >= to) throw new BadRequestException("The overview period must have a valid range.");
    return this.restaurants.adminOverview(from, to);
  }

  private parseDate(value: string | undefined, fallback: Date, label: string) {
    if (!value) return fallback;
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) throw new BadRequestException("Invalid " + label + " date.");
    return parsed;
  }

  async updateApproval(
    authorization: string | undefined,
    restaurantId: string,
    body: Record<string, unknown>,
  ) {
    const user = await this.requireAdmin(authorization);
    if (typeof body.approvalStatus !== "string" || !adminApprovalStates.has(body.approvalStatus)) {
      throw new BadRequestException("Choose UNDER_REVIEW, APPROVED, REJECTED, or SUSPENDED.");
    }
    const existing = await this.restaurants.findRestaurant(restaurantId);
    if (!existing) throw new NotFoundException("Restaurant not found.");
    if (
      body.approvalStatus === "UNDER_REVIEW" &&
      !["SUBMITTED", "UNDER_REVIEW"].includes(existing.approvalStatus)
    ) {
      throw new BadRequestException("Only a submitted restaurant can enter review.");
    }
    if (body.approvalStatus === "SUSPENDED" && existing.approvalStatus !== "APPROVED") {
      throw new BadRequestException("Only an approved restaurant can be suspended.");
    }
    if (body.approvalStatus === "APPROVED" && !["UNDER_REVIEW", "SUSPENDED"].includes(existing.approvalStatus)) {
      throw new BadRequestException("A restaurant must be under review or suspended before approval.");
    }
    const updated = await this.restaurants.updateApprovalAsAdmin(
      user.id,
      restaurantId,
      body.approvalStatus,
    );
    if (!updated) throw new NotFoundException("Restaurant not found.");
    return toPartnerRestaurant(updated);
  }
}
