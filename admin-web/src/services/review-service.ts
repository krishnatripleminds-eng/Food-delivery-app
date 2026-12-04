export interface DeliveryReview {
  id: string;
  orderNumber: string;
  restaurantId: string;
  restaurantName: string;
  restaurantRating: number;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  deliveryRating?: number;
  comment: string;
  partnerReply?: string | null;
  partnerReplyAt?: string | null;
  createdAt: string;
}

// Reviews are persisted and authorized by the API. This file intentionally only
// contains the shared response type; browser storage must never be authoritative.
