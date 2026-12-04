/** Stable query-key factories keep cache entries predictable across features. */
export const queryKeys = {
  partner: {
    all: ["partner"] as const,
    account: () => ["partner", "account"] as const,
    serviceZones: () => ["partner", "service-zones"] as const,
    orders: () => ["partner", "orders"] as const,
    order: (orderId: string) => ["partner", "orders", orderId] as const,
    menu: (restaurantId: string) => ["partner", "menu", restaurantId] as const,
  },
  discovery: {
    all: ["discovery"] as const,
    pageData: () => ["discovery", "page-data"] as const,
    restaurants: (filters: Record<string, unknown> = {}) => ["discovery", "restaurants", filters] as const,
  },
  customer: {
    orders: () => ["customer", "orders"] as const,
  },
  delivery: {
    all: ["delivery"] as const,
    profile: () => ["delivery", "profile"] as const,
    requests: () => ["delivery", "requests"] as const,
    active: () => ["delivery", "active"] as const,
    history: () => ["delivery", "history"] as const,
    notifications: () => ["delivery", "notifications"] as const,
  },
} as const;
