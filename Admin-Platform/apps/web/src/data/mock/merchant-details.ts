import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { demoImages } from "@/lib/demo-images";
import type { FoodItem, FoodType } from "@/types/discovery";
import type {
  CustomizationGroup,
  MenuCategory,
  MenuItem,
  MerchantDetails,
  MerchantMenuData,
  MerchantOffer,
  MerchantReviewSummary,
} from "@/types/merchant-detail";

interface ExtraMenuItem {
  name: string;
  category: string;
  description: string;
  image: string;
  foodType: FoodType;
  priceMinor: number;
  rating?: number;
  available?: boolean;
}

const extraItemsByMerchant: Record<string, ExtraMenuItem[]> = {
  "merchant-spice-garden": [
    {
      name: "Tandoori Chicken Tikka",
      category: "Starters",
      description: "Charred chicken, yoghurt marinade and house spices.",
      image: demoImages.chicken,
      foodType: "NON_VEG",
      priceMinor: 28900,
      rating: 4.7,
    },
    {
      name: "Butter Chicken Bowl",
      category: "Main Course",
      description: "Creamy tomato gravy with tender chicken and steamed rice.",
      image: demoImages.curry,
      foodType: "NON_VEG",
      priceMinor: 34900,
      rating: 4.8,
    },
    {
      name: "Chicken Seekh Kebab",
      category: "Starters",
      description: "Smoky minced chicken kebabs with mint chutney.",
      image: demoImages.chicken,
      foodType: "NON_VEG",
      priceMinor: 26900,
      rating: 4.6,
    },
    {
      name: "Masala Chaas",
      category: "Beverages",
      description: "Chilled spiced buttermilk with cumin and herbs.",
      image: demoImages.juice,
      foodType: "NON_VEG",
      priceMinor: 7900,
    },
  ],
  "merchant-green-table": [
    {
      name: "Roasted Paneer Bowl",
      category: "Bowls",
      description: "Roasted paneer, brown rice and seasonal vegetables.",
      image: demoImages.healthy,
      foodType: "VEG",
      priceMinor: 31900,
      rating: 4.8,
    },
    {
      name: "Citrus Quinoa Salad",
      category: "Salads",
      description: "Quinoa, citrus, avocado and toasted seeds.",
      image: demoImages.salad,
      foodType: "VEG",
      priceMinor: 28900,
      rating: 4.7,
    },
  ],
  "merchant-regency": [
    {
      name: "Creamy Mushroom Soup",
      category: "Starters",
      description: "Slow-cooked mushrooms with herbs and cream.",
      image: demoImages.curry,
      foodType: "VEG",
      priceMinor: 22900,
      rating: 4.5,
    },
    {
      name: "Herb Chicken Pasta",
      category: "Main Course",
      description: "Pasta tossed with grilled chicken and garden herbs.",
      image: demoImages.pasta,
      foodType: "NON_VEG",
      priceMinor: 48900,
      rating: 4.7,
    },
    {
      name: "Hotel Chocolate Slice",
      category: "Desserts",
      description: "Rich chocolate cake finished with ganache.",
      image: demoImages.dessert,
      foodType: "VEG",
      priceMinor: 24900,
      rating: 4.6,
    },
    {
      name: "Fresh Lime Soda",
      category: "Beverages",
      description: "Lime, soda and a choice of sweet or salted finish.",
      image: demoImages.juice,
      foodType: "VEG",
      priceMinor: 11900,
    },
  ],
  "merchant-dumpling-room": [
    {
      name: "Crispy Chilli Tofu",
      category: "Starters",
      description: "Crisp tofu tossed with peppers and chilli glaze.",
      image: demoImages.dumplings,
      foodType: "VEG",
      priceMinor: 24900,
      rating: 4.5,
    },
    {
      name: "Chicken Wok Noodles",
      category: "Noodles",
      description: "Wok-tossed noodles with chicken and vegetables.",
      image: demoImages.noodles,
      foodType: "NON_VEG",
      priceMinor: 29900,
      rating: 4.6,
    },
  ],
  "merchant-dosa-works": [
    {
      name: "Mini Idli Sambar",
      category: "Tiffin",
      description: "Soft mini idlis soaked in aromatic sambar.",
      image: demoImages.dosa,
      foodType: "VEG",
      priceMinor: 13900,
      rating: 4.7,
    },
    {
      name: "Filter Coffee",
      category: "Beverages",
      description: "Traditional South Indian filter coffee.",
      image: demoImages.coffee,
      foodType: "VEG",
      priceMinor: 6900,
      rating: 4.8,
    },
  ],
  "merchant-midnight-bakes": [
    {
      name: "Belgian Chocolate Tart",
      category: "Desserts",
      description: "Dark chocolate ganache in a crisp tart shell.",
      image: demoImages.dessert,
      foodType: "VEG",
      priceMinor: 27900,
      rating: 4.6,
    },
    {
      name: "Cold Brew Coffee",
      category: "Beverages",
      description: "Slow-steeped coffee served chilled.",
      image: demoImages.coffee,
      foodType: "VEG",
      priceMinor: 18900,
      rating: 4.5,
    },
  ],
  "merchant-stone-oven": [
    {
      name: "Truffle Mushroom Pizza",
      category: "Pizza",
      description: "Roasted mushrooms, mozzarella and truffle oil.",
      image: demoImages.pizza,
      foodType: "VEG",
      priceMinor: 44900,
      rating: 4.8,
    },
    {
      name: "Garlic Herb Bread",
      category: "Sides",
      description: "Stone-baked bread with garlic butter and herbs.",
      image: demoImages.pizzaOven,
      foodType: "VEG",
      priceMinor: 18900,
      rating: 4.6,
    },
  ],
  "merchant-borough-burger": [
    {
      name: "Crispy Chicken Sliders",
      category: "Burgers",
      description: "Two crisp chicken sliders with house slaw.",
      image: demoImages.burger,
      foodType: "NON_VEG",
      priceMinor: 28900,
      rating: 4.6,
    },
    {
      name: "Loaded Chicken Fries",
      category: "Sides",
      description: "Fries topped with chicken, cheese and smoky sauce.",
      image: demoImages.burgerStack,
      foodType: "NON_VEG",
      priceMinor: 24900,
      rating: 4.5,
    },
  ],
  "merchant-saffron-tiffin": [
    {
      name: "Palak Paneer Combo",
      category: "Main Course",
      description: "Spinach paneer, jeera rice and phulka.",
      image: demoImages.curry,
      foodType: "VEG",
      priceMinor: 25900,
      rating: 4.8,
    },
    {
      name: "Gulab Jamun",
      category: "Desserts",
      description: "Warm milk dumplings in cardamom syrup.",
      image: demoImages.dessert,
      foodType: "VEG",
      priceMinor: 9900,
      rating: 4.7,
    },
  ],
  "merchant-coastal-catch": [
    {
      name: "Coastal Chicken Curry",
      category: "Main Course",
      description: "Chicken simmered in a roasted coastal masala.",
      image: demoImages.curry,
      foodType: "NON_VEG",
      priceMinor: 39900,
      rating: 4.6,
    },
    {
      name: "Pepper Chicken Bites",
      category: "Starters",
      description: "Crisp chicken tossed with cracked pepper.",
      image: demoImages.chicken,
      foodType: "NON_VEG",
      priceMinor: 29900,
      rating: 4.5,
    },
  ],
  "merchant-noodle-district": [
    {
      name: "Chilli Paneer Noodles",
      category: "Noodles",
      description: "Wok noodles with chilli paneer and vegetables.",
      image: demoImages.noodles,
      foodType: "VEG",
      priceMinor: 26900,
      rating: 4.6,
    },
    {
      name: "Chicken Dumpling Soup",
      category: "Soups",
      description: "Clear broth with chicken dumplings and greens.",
      image: demoImages.dumplings,
      foodType: "NON_VEG",
      priceMinor: 24900,
      rating: 4.7,
    },
  ],
  "merchant-citrus-cafe": [
    {
      name: "Avocado Toast",
      category: "Breakfast",
      description: "Sourdough, avocado, tomato and toasted seeds.",
      image: demoImages.salad,
      foodType: "VEG",
      priceMinor: 25900,
      rating: 4.7,
    },
    {
      name: "Classic Tiramisu",
      category: "Desserts",
      description: "Coffee-soaked sponge with mascarpone cream.",
      image: demoImages.dessert,
      foodType: "VEG",
      priceMinor: 22900,
      rating: 4.6,
    },
  ],
};

function slugify(value: string) {
  return value
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function categoryForFood(item: FoodItem) {
  const name = item.name.toLocaleLowerCase();
  if (item.merchantId === "merchant-stone-oven") return "Pizza";
  if (name.includes("biryani")) return "Biryani";
  if (name.includes("pizza")) return "Pizza";
  if (name.includes("burger") || name.includes("stack")) return "Burgers";
  if (name.includes("dumpling")) return "Dumplings";
  if (name.includes("dosa")) return "Dosa";
  if (name.includes("noodle")) return "Noodles";
  if (name.includes("coffee") || name.includes("cooler")) return "Beverages";
  if (name.includes("cake") || name.includes("doughnut")) return "Desserts";
  if (name.includes("salad")) return "Salads";
  if (name.includes("bowl")) return "Bowls";
  return "Main Course";
}

function customizationFor(itemId: string, name: string, category = ""): CustomizationGroup[] {
  const normalized = `${name} ${category}`.toLocaleLowerCase();
  if (normalized.includes("pizza")) {
    return [
      {
        id: `${itemId}-size`,
        name: "Choose a size",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        options: [
          { id: "small", name: "Small", priceDeltaMinor: 0, available: true },
          { id: "medium", name: "Medium", priceDeltaMinor: 12000, available: true },
          { id: "large", name: "Large", priceDeltaMinor: 22000, available: true },
        ],
      },
      {
        id: `${itemId}-extras`,
        name: "Add extras",
        selectionType: "MULTIPLE",
        required: false,
        minimumSelections: 0,
        maximumSelections: 2,
        options: [
          { id: "extra-cheese", name: "Extra cheese", priceDeltaMinor: 6000, available: true },
          { id: "jalapenos", name: "Jalapeños", priceDeltaMinor: 3500, available: true },
        ],
      },
    ];
  }
  if (normalized.includes("biryani") || normalized.includes("dumpling")) {
    return [
      {
        id: `${itemId}-portion`,
        name: "Choose a portion",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        options: [
          { id: "regular", name: "Regular", priceDeltaMinor: 0, available: true },
          { id: "large", name: "Large", priceDeltaMinor: 11000, available: true },
        ],
      },
    ];
  }
  if (normalized.includes("burger") || normalized.includes("stack")) {
    return [
      {
        id: `${itemId}-extras`,
        name: "Make it yours",
        selectionType: "MULTIPLE",
        required: false,
        minimumSelections: 0,
        maximumSelections: 2,
        options: [
          { id: "extra-cheese", name: "Extra cheese", priceDeltaMinor: 4500, available: true },
          { id: "extra-patty", name: "Extra patty", priceDeltaMinor: 9500, available: true },
        ],
      },
    ];
  }
  return [];
}

function menuItemsForMerchant(merchantId: string): MenuItem[] {
  const popular = mockLandingDiscoveryData.popularFood
    .filter((item) => item.merchantId === merchantId)
    .map((item, index) => {
      const category = categoryForFood(item);
      return {
        id: item.id,
        merchantId,
        categoryId: slugify(category),
        name: item.name,
        description: `A guest favourite prepared fresh by ${item.merchantName}.`,
        image: item.image,
        imageAlt: item.imageAlt,
        priceMinor: item.priceMinor,
        foodType: item.foodType,
        available: item.available,
        rating: item.rating,
        isPopular: index === 0,
        customizationGroups: customizationFor(item.id, item.name, category),
      } satisfies MenuItem;
    });
  const extras = (extraItemsByMerchant[merchantId] ?? []).map((item, index) => {
    const id = `${merchantId}-${slugify(item.name)}`;
    return {
      id,
      merchantId,
      categoryId: slugify(item.category),
      name: item.name,
      description: item.description,
      image: item.image,
      imageAlt: item.name,
      priceMinor: item.priceMinor,
      foodType: item.foodType,
      available: item.available ?? true,
      rating: item.rating,
      isPopular: index === 0 && popular.length === 0,
      customizationGroups: customizationFor(id, item.name, item.category),
    } satisfies MenuItem;
  });
  return [...popular, ...extras];
}

export const mockMerchantMenus: Record<string, MerchantMenuData> = Object.fromEntries(
  mockLandingDiscoveryData.merchants.map((merchant) => {
    const items = menuItemsForMerchant(merchant.id);
    const categoryNames = Array.from(new Set(items.map((item) => item.categoryId)));
    const categories: MenuCategory[] = categoryNames.map((categoryId, index) => ({
      id: categoryId,
      merchantId: merchant.id,
      name:
        items
          .find((item) => item.categoryId === categoryId)
          ?.categoryId.split("-")
          .map((part) => `${part[0]?.toLocaleUpperCase() ?? ""}${part.slice(1)}`)
          .join(" ") ?? categoryId,
      sortOrder: index,
    }));
    return [merchant.id, { categories, items }];
  }),
);

export const mockMerchantDetails: Record<string, MerchantDetails> = Object.fromEntries(
  mockLandingDiscoveryData.merchants.map((merchant) => [
    merchant.id,
    {
      merchant,
      about: `${merchant.name} serves ${merchant.cuisine.join(", ")} favourites from its ${merchant.businessType === "HOTEL" ? "hotel kitchen" : "neighbourhood restaurant"}.`,
      address: `${merchant.area}, Bengaluru`,
      operatingHours: merchant.isOpen
        ? "Open today • 9:00 AM–11:00 PM"
        : "Closed now • 10:00 AM–11:30 PM",
      nextOpeningTime: merchant.isOpen ? undefined : "Opens tomorrow at 10:00 AM",
      deliveryCoverage: `Delivering to ${merchant.area} and nearby areas`,
    },
  ]),
);

export const mockMerchantOffers: Record<string, MerchantOffer[]> = Object.fromEntries(
  mockLandingDiscoveryData.merchants.map((merchant) => [
    merchant.id,
    [
      {
        id: `${merchant.id}-primary-offer`,
        merchantId: merchant.id,
        title: merchant.offerLabel ?? "₹75 off above ₹499",
        description: "Demo offer • final eligibility will be confirmed by the backend.",
        isDemo: true,
      },
    ],
  ]),
);

export const mockMerchantReviewSummaries: Record<string, MerchantReviewSummary> =
  Object.fromEntries(
    mockLandingDiscoveryData.merchants.map((merchant) => [
      merchant.id,
      { merchantId: merchant.id, rating: merchant.rating, ratingCount: merchant.ratingCount },
    ]),
  );
