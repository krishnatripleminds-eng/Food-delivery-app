import type {
  DietaryFilter,
  DiscoveryPageData,
  LandingDiscoveryData,
  Merchant,
  MerchantSearchParams,
} from "@/types/discovery";
import type {
  MerchantDetails,
  MerchantMenuData,
  MerchantOffer,
  MerchantReviewSummary,
} from "@/types/merchant-detail";

export interface MerchantServiceOptions {
  simulateError?: boolean;
}

export interface DiscoveryService {
  getLandingData(): Promise<LandingDiscoveryData>;
  getDiscoveryData(): Promise<DiscoveryPageData>;
  searchMerchants(params: MerchantSearchParams): Promise<Merchant[]>;
  getMerchantById(merchantId: string): Promise<Merchant | null>;
  getMerchantDetails(
    merchantId: string,
    options?: MerchantServiceOptions,
  ): Promise<MerchantDetails | null>;
  getMerchantMenu(
    merchantId: string,
    options?: MerchantServiceOptions,
  ): Promise<MerchantMenuData | null>;
  getMerchantOffers(merchantId: string, options?: MerchantServiceOptions): Promise<MerchantOffer[]>;
  getMerchantReviewSummary(
    merchantId: string,
    options?: MerchantServiceOptions,
  ): Promise<MerchantReviewSummary | null>;
}

export function matchesDietaryFilter(
  dietaryAvailability: Merchant["dietaryAvailability"],
  filter: DietaryFilter,
) {
  return filter === "ALL" || dietaryAvailability.includes(filter);
}

export function merchantDetailHref(merchantId: string) {
  return `/restaurants/${encodeURIComponent(merchantId)}`;
}
