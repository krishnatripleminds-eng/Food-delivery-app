import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { router, useFocusEffect } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  getRestaurantMenu,
  listRestaurants,
  listOrders,
  getProfile,
  type PublicMenuItem,
  type PublicRestaurant,
} from "../services/restaurant-api";
import { useAuth } from "../state/auth";
import { useCart } from "../state/cart";
import { BottomNav } from "../components/BottomNav";
import * as Location from "expo-location";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { normalizeImageSource } from "../utils/image-source";
import { colors, radii, shadows } from "../theme";
import { loadNotifications, syncOrderNotifications } from "../services/notifications";

const FAVORITES_KEY = "mealora.favorite.restaurants";
const PROFILE_DRAFT_KEY = "mealora.profile.draft";
const AnimatedFlatList = Animated.createAnimatedComponent(FlatList<PublicRestaurant>);
type HomeFoodResult = { item: PublicMenuItem; restaurant: PublicRestaurant; category: string };

const previewRestaurants: PublicRestaurant[] = [
  {
    id: "preview-1",
    slug: "curry-leaf",
    displayName: "Curry Leaf Kitchen",
    description: "Comforting Indian plates, made fresh.",
    logoUrl: null,
    coverImageUrl: null,
    businessType: "RESTAURANT",
    cuisines: ["North Indian", "Biryani"],
    addressSummary: "Indiranagar, Bengaluru",
    locality: "Indiranagar",
    city: "Bengaluru",
    operationalStatus: "OPEN",
    minimumOrderMinor: 25000,
    deliveryEta: { min: 28, max: 35 },
    deliveryFeeMinor: 3900,
  },
  {
    id: "preview-2",
    slug: "green-bowl",
    displayName: "Green Bowl Co.",
    description: "Bright bowls and nourishing sides.",
    logoUrl: null,
    coverImageUrl: null,
    businessType: "RESTAURANT",
    cuisines: ["Healthy", "Salads"],
    addressSummary: "Koramangala, Bengaluru",
    locality: "Koramangala",
    city: "Bengaluru",
    operationalStatus: "OPEN",
    minimumOrderMinor: 30000,
    deliveryEta: { min: 20, max: 30 },
    deliveryFeeMinor: 0,
  },
];
const money = (minor: number) => `₹${Math.round(minor / 100)}`;
// Real Mealora website food photography, rotated deterministically per card.
const mealoraFoodImages = [
  "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=1200&q=82",
];
const mealoraRestaurantImages = [
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1579684947550-22e945225d9a?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=82",
  "https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=1200&q=82",
];
const mealoraFoodImage = (key: string) =>
  mealoraFoodImages[
    Math.abs(
      [...key].reduce((total, character) => total + character.charCodeAt(0), 0),
    ) % mealoraFoodImages.length
  ];
const cravingImages: Record<string, string[]> = {
  pizza: [
    "https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=82",
  ],
  burgers: [
    "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1550547660-d9450f859349?auto=format&fit=crop&w=900&q=82",
  ],
  chicken: [
    "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=900&q=82",
  ],
  salads: [
    "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=900&q=82",
  ],
  sides: [
    "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=900&q=82",
  ],
  drinks: [
    "https://images.unsplash.com/photo-1546173159-315724a31696?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=900&q=82",
  ],
  desserts: [
    "https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=900&q=82",
    "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=900&q=82",
  ],
};
const cravingImageFor = (craving: string, itemId: string) => {
  const images = cravingImages[craving.toLowerCase()] ?? mealoraFoodImages;
  const index = Math.abs([...itemId].reduce((total, character) => total + character.charCodeAt(0), 0)) % images.length;
  return images[index];
};
const quickCategories = [
  ["https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=220&q=80", "All"],
  ["https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&fit=crop&w=220&q=80", "Pizza"],
  ["https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=220&q=80", "Burgers"],
  ["https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=220&q=80", "Chicken"],
  ["https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=220&q=80", "Salads"],
  ["https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=220&q=80", "Sides"],
  ["https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=220&q=80", "Drinks"],
  ["https://images.unsplash.com/photo-1551024506-0bccd828d307?auto=format&fit=crop&w=220&q=80", "Desserts"],
];
const popularPicks = [
  ["Bestseller", "Signature burger", "Juicy grilled patty with fresh greens", "₹249", "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=500&q=85", "Burgers"],
  ["Popular", "Crispy bites", "Golden bites with a creamy dip", "₹189", "https://images.unsplash.com/photo-1562967914-608f82629710?auto=format&fit=crop&w=500&q=85", "Chicken"],
  ["Save 15%", "Waffle fries", "Crispy outside, tender inside", "₹129", "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?auto=format&fit=crop&w=500&q=85", "Sides"],
] as const;
const exploreTiles = [
  ["tag-outline", "Offers", "/offers"],
  ["star-four-points-outline", "Top picks", "/search"],
  ["leaf-circle-outline", "Healthy", "/search"],
  ["silverware-fork-knife", "Gourmet", "/search"],
] as const;

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const tapHaptic = () => {
  try {
    const haptics = require("expo-haptics") as { impactAsync?: (style: string) => Promise<void>; ImpactFeedbackStyle?: { Light?: string } };
    if (haptics.impactAsync) void haptics.impactAsync(haptics.ImpactFeedbackStyle?.Light ?? "light");
  } catch {
    // expo-haptics is optional; tactile animation remains the fallback.
  }
};

function TactilePressable({ children, onPress, style, scaleTo = 0.97, ...rest }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => { tapHaptic(); Animated.spring(scale, { toValue: scaleTo, friction: 7, tension: 260, useNativeDriver: true }).start(); };
  const pressOut = () => Animated.spring(scale, { toValue: 1, friction: 7, tension: 220, useNativeDriver: true }).start();
  return <AnimatedPressable {...rest} onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} style={[style, { transform: [{ scale }] }]}>{children}</AnimatedPressable>;
}

function CravingProductEntrance({ children, index }: { children: any; index: number }) {
  const entrance = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(entrance, { toValue: 1, delay: index * 65, friction: 8, tension: 120, useNativeDriver: true }).start();
  }, [entrance, index]);
  return <Animated.View style={{ opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>{children}</Animated.View>;
}

export default function HomeScreen() {
  const auth = useAuth();
  const cart = useCart();
  const insets = useSafeAreaInsets();
  const pinnedSearchTop = insets.top + 8;
  const navTranslateY = useRef(new Animated.Value(0)).current;
  const stickySearchTranslateY = useRef(new Animated.Value(0)).current;
  const stickySearchTopRef = useRef(96);
  const lastScrollY = useRef(0);
  const homeListRef = useRef<FlatList<PublicRestaurant>>(null);
  const [restaurants, setRestaurants] = useState<PublicRestaurant[]>([]);
  const [foods, setFoods] = useState<HomeFoodResult[]>([]);
  const [selectedCraving, setSelectedCraving] = useState<string | null>(null);
  const [searchHeaderHeight, setSearchHeaderHeight] = useState(150);
  const [stickySearchTop, setStickySearchTop] = useState(96);
  const [searchPinned, setSearchPinned] = useState(false);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [freeOnly, setFreeOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [sortMode, setSortMode] = useState<"RELEVANCE" | "FASTEST" | "LOWEST_FEE">("RELEVANCE");
  const [dietaryFilter, setDietaryFilter] = useState<"ALL" | "VEG" | "NON_VEG" | "VEGAN">("ALL");
  const [maxDeliveryMinutes, setMaxDeliveryMinutes] = useState<"ANY" | "30" | "45">("ANY");
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [locationLabel, setLocationLabel] = useState("Bengaluru · Home");
  const [locationBusy, setLocationBusy] = useState(false);
  const promoIndex = 0;
  const [unreadNotificationCount, setUnreadNotificationCount] = useState(0);
  const [profileName, setProfileName] = useState("");
  const [cartToast, setCartToast] = useState<string | null>(null);
  const cartToastOpacity = useRef(new Animated.Value(0)).current;
  const cartToastTranslateY = useRef(new Animated.Value(12)).current;
  const cartToastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heroEntrance = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.timing(heroEntrance, { toValue: 1, duration: 420, useNativeDriver: true }).start(); }, [heroEntrance]);
  const refreshProfileName = useCallback(async () => {
    let active = true;
    if (!auth.user) { setProfileName(""); return; }
    const fallback = auth.user.displayName?.trim() || auth.user.email?.split("@")[0] || "Food Lover";
    if (active) setProfileName(fallback);
    const saved = await AsyncStorage.getItem(`${PROFILE_DRAFT_KEY}:${auth.user.uid}`).catch(() => null);
    const draft = saved ? JSON.parse(saved) as { name?: string } : null;
    if (active && draft?.name?.trim()) setProfileName(draft.name.trim());
    const token = await auth.token();
    if (!token) return;
    const profile = await getProfile(token).catch(() => null);
    if (active && profile?.displayName?.trim()) setProfileName(profile.displayName.trim());
  }, [auth]);
  useFocusEffect(useCallback(() => { void refreshProfileName(); }, [refreshProfileName]));
  useFocusEffect(useCallback(() => {
    let active = true;
    const userId = auth.user?.uid;
    if (!userId) { setUnreadNotificationCount(0); return () => { active = false; }; }
    void (async () => {
      let notifications = await loadNotifications(userId);
      if (active) setUnreadNotificationCount(notifications.filter((item) => !item.read).length);
      const token = await auth.token();
      if (!token) return;
      const orders = await listOrders(token).catch(() => null);
      if (!orders) return;
      notifications = await syncOrderNotifications(userId, orders);
      if (active) setUnreadNotificationCount(notifications.filter((item) => !item.read).length);
    })();
    return () => { active = false; };
  }, [auth]));
  const handleScroll = (event: { nativeEvent: { contentOffset: { y: number } } }) => {
    const y = event.nativeEvent.contentOffset.y;
    const scrollingDown = y > lastScrollY.current + 4;
    const scrollingUp = y < lastScrollY.current - 4;
    const stickySearchTravel = Math.max(0, stickySearchTopRef.current - pinnedSearchTop);
    stickySearchTranslateY.setValue(-Math.min(Math.max(y, 0), stickySearchTravel));
    const nextSearchPinned = stickySearchTravel > 0 && y >= stickySearchTravel - 1;
    setSearchPinned((current) => current === nextSearchPinned ? current : nextSearchPinned);
    if (scrollingDown && y > 30) {
      Animated.timing(navTranslateY, { toValue: 110, duration: 220, useNativeDriver: true }).start();
    } else if (scrollingUp) {
      Animated.timing(navTranslateY, { toValue: 0, duration: 220, useNativeDriver: true }).start();
    }
    lastScrollY.current = y;
  };
  const selectCraving = (label: string | null) => {
    setSelectedCraving(label);
  };
  const renderCravingRail = () => (
    <>
      <Text style={styles.railTitle}>What are you craving?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRail}>
        {quickCategories.map(([icon, label]) => (
          <TactilePressable
            key={label}
            accessibilityRole="button"
            accessibilityState={{ selected: label === "All" ? !selectedCraving : selectedCraving === label }}
            style={[styles.categoryTile, (label === "All" ? !selectedCraving : selectedCraving === label) && styles.categoryTileActive]}
            onPress={() => selectCraving(label === "All" ? null : label)}
          >
            <Image source={normalizeImageSource(icon)} style={styles.categoryImage} />
            <Text style={styles.categoryLabel}>{label}</Text>
          </TactilePressable>
        ))}
      </ScrollView>
    </>
  );
  const openNotifications = () => router.push("/notifications");
  const openCart = () => router.push("/cart");
  const showCartToast = (title: string) => {
    if (cartToastTimer.current) clearTimeout(cartToastTimer.current);
    setCartToast(title);
    cartToastOpacity.setValue(0);
    cartToastTranslateY.setValue(12);
    Animated.parallel([
      Animated.timing(cartToastOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(cartToastTranslateY, { toValue: 0, friction: 8, tension: 180, useNativeDriver: true }),
    ]).start();
    cartToastTimer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(cartToastOpacity, { toValue: 0, duration: 180, useNativeDriver: true }),
        Animated.timing(cartToastTranslateY, { toValue: 12, duration: 180, useNativeDriver: true }),
      ]).start(() => setCartToast(null));
    }, 1800);
  };
  const openPopularPick = (title: string, category: string) => {
    const words = title.toLowerCase().split(/\s+/).filter((word) => word.length > 3);
    const relatedFood = foods.find(({ item }) => words.some((word) => item.name.toLowerCase().includes(word)));
    const restaurant = relatedFood?.restaurant ?? restaurants[0];
    if (restaurant) {
      router.push(`/restaurants/${restaurant.slug}`);
      return;
    }
    selectCraving(category);
  };
  const addPopularPick = (title: string, price: string, image: string) => {
    const restaurant = restaurants[0];
    if (!restaurant) { selectCraving("Burgers"); return; }
    cart.add({ id: `home-${title.toLowerCase().replaceAll(" ", "-")}`, menuItemId: `home-${title.toLowerCase().replaceAll(" ", "-")}`, name: title, priceMinor: Number(price.replace(/[^0-9]/g, "")) * 100, restaurantSlug: restaurant.slug, restaurantId: restaurant.id, imageUrl: image });
    showCartToast(`${title} added to cart`);
  };
  const removePopularPick = (title: string) => {
    cart.remove(`home-${title.toLowerCase().replaceAll(" ", "-")}`);
    showCartToast(`${title} removed from cart`);
  };
  const chooseLocation = async () => {
    if (locationBusy) return;
    setLocationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") return;
      let position: Location.LocationObject | null = null;
      try {
        position = await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
        ]);
      } catch {
        position = null;
      }
      position = position ?? await Location.getLastKnownPositionAsync();
      if (!position) {
        setLocationLabel("Bengaluru · Current");
        return;
      }
      const places = await Promise.race([
        Location.reverseGeocodeAsync(position.coords),
        new Promise<Location.LocationGeocodedAddress[]>((resolve) => setTimeout(() => resolve([]), 5000)),
      ]);
      const place = places[0];
      const city = place?.city || place?.district || place?.region || "Current location";
      setLocationLabel(`${city} · Current`);
    } catch {
      setLocationLabel("Bengaluru · Home");
    } finally {
      setLocationBusy(false);
    }
  };
  const loadRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const liveRestaurants = await listRestaurants();
      // An empty, successful API response means there are no published
      // restaurants yet. Keep the built-in preview available so the home
      // page does not look broken while the marketplace is being populated.
      const usePreviewRestaurants = liveRestaurants.length === 0;
      const nextRestaurants = usePreviewRestaurants ? previewRestaurants : liveRestaurants;
      const menuResults = await Promise.all(nextRestaurants.map(async (restaurant) => {
        if (restaurant.id.startsWith("preview-")) return [] as HomeFoodResult[];
        try {
          const menu = await getRestaurantMenu(restaurant.slug);
          return menu.categories.flatMap((category) => category.items.map((item) => ({ item, restaurant, category: category.name })));
        } catch {
          return [] as HomeFoodResult[];
        }
      }));
      setRestaurants(nextRestaurants);
      setFoods(menuResults.flat());
      setPreview(usePreviewRestaurants);
      if (usePreviewRestaurants) setError("Preview mode · no live restaurants are published yet.");
    } catch {
      setRestaurants(previewRestaurants);
      setFoods([]);
      setPreview(true);
      setError("Preview mode · local restaurant service is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);
  useFocusEffect(useCallback(() => {
    void loadRestaurants();
  }, [loadRestaurants]));
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = restaurants.filter((restaurant) =>
      [restaurant.displayName, ...restaurant.cuisines, restaurant.locality]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(needle),
    );
      const filteredByOffer = freeOnly
      ? matches.filter((restaurant) => restaurant.deliveryFeeMinor === 0)
      : matches;
    const filteredByAvailability = openOnly
      ? filteredByOffer.filter((restaurant) => restaurant.operationalStatus === "OPEN")
      : filteredByOffer;
    const dietaryRestaurantIds = dietaryFilter === "ALL"
      ? null
      : new Set(foods.filter(({ item }) => item.dietaryType === dietaryFilter || (dietaryFilter === "VEG" && item.dietaryType === "VEGAN")).map(({ restaurant }) => restaurant.id));
    const filteredByDiet = dietaryRestaurantIds
      ? filteredByAvailability.filter((restaurant) => dietaryRestaurantIds.has(restaurant.id))
      : filteredByAvailability;
    const filteredByEta = maxDeliveryMinutes === "ANY"
      ? filteredByDiet
      : filteredByDiet.filter((restaurant) => (restaurant.deliveryEta?.max ?? 999) <= Number(maxDeliveryMinutes));
    return [...filteredByEta].sort((left, right) => sortMode === "FASTEST"
      ? (left.deliveryEta?.max ?? 999) - (right.deliveryEta?.max ?? 999)
      : sortMode === "LOWEST_FEE"
        ? left.deliveryFeeMinor - right.deliveryFeeMinor
        : left.displayName.localeCompare(right.displayName));
  }, [dietaryFilter, foods, freeOnly, maxDeliveryMinutes, openOnly, query, restaurants, sortMode]);
  const activeFilterCount = [freeOnly, openOnly, dietaryFilter !== "ALL", maxDeliveryMinutes !== "ANY", sortMode !== "RELEVANCE"].filter(Boolean).length;
  const clearFilters = () => {
    setFreeOnly(false);
    setOpenOnly(false);
    setDietaryFilter("ALL");
    setMaxDeliveryMinutes("ANY");
    setSortMode("RELEVANCE");
  };
  const cravingFoods = useMemo(() => {
    if (!selectedCraving) return [];
    const needle = selectedCraving.toLowerCase();
    return foods.filter(({ item, restaurant, category }) => {
      if (!item.available) return false;
      const dishText = `${item.name} ${item.description ?? ""}`.toLowerCase();
      const categoryText = category.toLowerCase();
      const aliases: Record<string, string[]> = {
        pizza: ["pizza", "margherita", "pepperoni"],
        burgers: ["burger", "hamburger", "patty"],
        chicken: ["chicken", "tikka", "popcorn"],
        salads: ["salad", "bowl", "quinoa", "healthy", "greens"],
        sides: ["side", "fries", "bites", "naan"],
        drinks: ["drink", "cooler", "soda", "beverage"],
        desserts: ["dessert", "brownie", "sundae", "sweet"],
      };
      const matchesDish = (aliases[needle] ?? [needle]).some((term) => dishText.includes(term));
      const matchesExactCategory = categoryText === needle || (categoryText.startsWith(`${needle} `) && !categoryText.includes("&"));
      return matchesDish || matchesExactCategory;
    });
  }, [foods, selectedCraving]);
  const openPromoRestaurant = () => {
    const advertisedSlug = restaurants.length > 0
      ? restaurants[promoIndex % restaurants.length].slug
      : "mealora-demo-kitchen";
    router.push(`/restaurants/${advertisedSlug}`);
  };
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      {searchPinned && (
        <View pointerEvents="none" style={[styles.stickySafeAreaGuard, { height: pinnedSearchTop }]} />
      )}
      <Animated.View
        onLayout={(event) => {
          const height = Math.ceil(event.nativeEvent.layout.height);
          setSearchHeaderHeight((current) => Math.abs(current - height) > 1 ? height : current);
        }}
        style={[styles.stickySearchHeader, { top: stickySearchTop, transform: [{ translateY: stickySearchTranslateY }] }]}
      >
        <View style={styles.searchWrap}>
          <Pressable onPress={() => router.push("/search")} accessibilityRole="button" accessibilityLabel="Search restaurants, cuisines or dishes" style={styles.searchInputButton}>
            <MaterialCommunityIcons name="magnify" size={20} color="#526159" style={styles.searchIcon} />
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.searchPlaceholder}>Restaurants, dishes or cuisines</Text>
          </Pressable>
          <Pressable onPress={() => setFilterSheetVisible(true)} accessibilityRole="button" accessibilityLabel="Open restaurant filters" style={styles.searchAction}>
            <MaterialCommunityIcons name="tune-variant" size={18} color="#FFFDF8" />
            {activeFilterCount > 0 && <Text style={styles.searchFilterCount}>{activeFilterCount}</Text>}
          </Pressable>
        </View>
        {renderCravingRail()}
      </Animated.View>
      <AnimatedFlatList
        ref={homeListRef}
        style={styles.list}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        data={filtered}
        keyExtractor={(item) => item.id}
        numColumns={1}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.listHeaderFlow}>
            <View style={styles.topline}>
              <Pressable onPress={() => router.push("/menu")} accessibilityLabel="Open app menu" style={styles.menuButton}>
                <MaterialCommunityIcons name="menu" size={23} color="#123D32" />
              </Pressable>
              <Pressable onPress={() => void chooseLocation()} style={styles.brandCopy}>
                <Text style={styles.brandName}>Mealora</Text>
                <Text numberOfLines={1} ellipsizeMode="tail" style={styles.brandTagline}>{profileName ? `Good food for ${profileName}` : "Local food, ready when you are"}</Text>
              </Pressable>
              <View style={styles.headerActions}>
                <Pressable onPress={openNotifications} accessibilityLabel="Open notifications" style={styles.headerIconButton}>
                  <MaterialCommunityIcons name="bell-outline" size={22} color="#123D32" />
                  {unreadNotificationCount > 0 && <View style={styles.notificationDot}><Text style={styles.notificationText}>{unreadNotificationCount > 9 ? "9+" : unreadNotificationCount}</Text></View>}
                </Pressable>
                <Pressable onPress={openCart} accessibilityLabel="Open cart" style={styles.headerIconButton}>
                  <MaterialCommunityIcons name="shopping-outline" size={22} color="#123D32" />
                  {cart.count > 0 && <View style={styles.notificationDot}><Text style={styles.notificationText}>{cart.count > 9 ? "9+" : cart.count}</Text></View>}
                </Pressable>
              </View>
            </View>
            <Pressable onPress={() => void chooseLocation()} style={styles.locationStrip}>
              <MaterialCommunityIcons name="map-marker-outline" size={16} color="#123D32" />
              <Text numberOfLines={1} ellipsizeMode="tail" style={styles.locationStripText}>Deliver to {locationBusy ? "Locating…" : locationLabel}</Text>
            </Pressable>
            <View
              style={{ height: searchHeaderHeight }}
              onLayout={(event) => {
                const top = Math.max(pinnedSearchTop, Math.round(event.nativeEvent.layout.y + 12));
                stickySearchTopRef.current = top;
                setStickySearchTop((current) => current === top ? current : top);
              }}
            />
            {selectedCraving && <View style={styles.cravingSection}>
              <View style={styles.sectionRowCompact}><View><Text style={styles.sectionEyebrow}>Showing on home</Text><Text style={styles.cravingTitle}>{selectedCraving} near you</Text></View><Pressable onPress={() => selectCraving(null)}><Text style={styles.clearCraving}>Clear</Text></Pressable></View>
              {cravingFoods.length > 0 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.foodRail}>
                {cravingFoods.map(({ item, restaurant, category }, index) => <CravingProductEntrance key={`${restaurant.id}-${item.id}`} index={index}><Pressable onPress={() => router.push(`/restaurants/${restaurant.slug}`)} style={({ pressed }) => [styles.foodHomeCard, pressed && styles.cardPressed]}>
                  <View style={styles.foodHomeImageWrap}><Image source={normalizeImageSource(item.imageUrl, normalizeImageSource(cravingImageFor(selectedCraving, item.id)))} style={styles.foodHomeImage} /><View style={styles.foodHomeCategoryBadge}><Text numberOfLines={1} style={styles.foodHomeCategory}>{category}</Text></View></View>
                  <View style={styles.foodHomeBody}><Text numberOfLines={1} style={styles.foodHomeName}>{item.name}</Text><Text numberOfLines={1} style={styles.foodHomeRestaurant}>{restaurant.displayName}</Text><View style={styles.foodHomeMeta}><Text style={styles.foodHomePrice}>{money(item.priceMinor)}</Text><View style={styles.foodHomeAction}><MaterialCommunityIcons name="arrow-right" size={15} color="#123D32" /></View></View></View>
                </Pressable></CravingProductEntrance>)}
              </ScrollView> : <View style={styles.inlineEmpty}><MaterialCommunityIcons name="food-off-outline" size={22} color="#68766E" /><Text style={styles.cravingEmpty}>No {selectedCraving.toLowerCase()} dishes are available right now</Text></View>}
            </View>}
            <AnimatedPressable onPress={openPromoRestaurant} accessibilityRole="button" accessibilityLabel="Open advertised restaurant" style={[styles.promoHero, { opacity: heroEntrance, transform: [{ translateY: heroEntrance.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>
               <Image source={normalizeImageSource(mealoraFoodImages[promoIndex])} resizeMode="cover" style={styles.promoImage} />
              <View style={styles.promoImageShade} />
              <View style={styles.promoImageShadeStrong} />
              <View style={styles.promoCopy}>
                <View style={styles.promoLive}><View style={styles.promoLiveDot} /><Text style={styles.promoLiveText}>Live nearby</Text></View>
                <Text style={styles.promoEyebrow}>From kitchens near you</Text>
                <Text style={styles.promoTitle}>Dinner,{`\n`}sorted</Text>
                <Text style={styles.promoSubtitle}>Fresh dishes, clear delivery times, one easy order</Text>
                <View style={styles.promoFooter}>
                  <Pressable onPress={openPromoRestaurant} style={styles.promoButton}>
                    <Text style={styles.promoButtonText}>Browse restaurants</Text>
                    <MaterialCommunityIcons name="arrow-right" size={16} color="#123D32" />
                  </Pressable>
                   <View style={styles.promoMetaPill}><MaterialCommunityIcons name="clock-outline" size={13} color="#FFFDF8" /><Text style={styles.promoMeta}>25–35 min</Text></View>
                </View>
              </View>
            </AnimatedPressable>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionTitle}>Popular right now</Text>
              <Pressable onPress={() => router.push({ pathname: "/search", params: { q: "popular" } })} style={styles.inlineAction}><Text style={styles.seeAll}>View all</Text><MaterialCommunityIcons name="chevron-right" size={17} color="#B74732" /></Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.popularRail}>
              {popularPicks.map(([badge, title, copy, price, image, category]) => {
                const quantity = cart.items.find((item) => item.id === `home-${title.toLowerCase().replaceAll(" ", "-")}`)?.quantity ?? 0;
                return <TactilePressable key={title} onPress={() => openPopularPick(title, category)} accessibilityRole="button" accessibilityLabel={`Open ${title} restaurant menu`} style={styles.popularCard}>
                  <View style={styles.popularImageWrap}><Image source={normalizeImageSource(image)} style={styles.popularImage} /><Text style={styles.popularBadge}>{badge}</Text></View>
                  <View style={styles.popularBody}><Text numberOfLines={1} style={styles.popularTitle}>{title}</Text><Text numberOfLines={2} style={styles.popularCopy}>{copy}</Text><View style={styles.popularFooter}><Text style={styles.popularPrice}>{price}</Text>{quantity > 0 ? <View style={styles.popularQuantityControl}><Pressable onPress={(event) => { event.stopPropagation(); removePopularPick(title); }} style={({ pressed }) => [styles.popularQuantityButton, pressed && styles.cardPressed]} accessibilityLabel={`Remove one ${title}`}><Text style={styles.popularQuantityButtonText}>−</Text></Pressable><Text style={styles.popularQuantity}>{quantity}</Text><Pressable onPress={(event) => { event.stopPropagation(); addPopularPick(title, price, image); }} style={({ pressed }) => [styles.popularQuantityButton, pressed && styles.cardPressed]} accessibilityLabel={`Add another ${title}`}><Text style={styles.popularQuantityButtonText}>+</Text></Pressable></View> : <Pressable onPress={(event) => { event.stopPropagation(); addPopularPick(title, price, image); }} style={({ pressed }) => [styles.popularAdd, pressed && styles.cardPressed]} accessibilityLabel={`Add ${title} to cart`}><Text style={styles.popularAddText}>+ Add</Text></Pressable>}</View></View>
                </TactilePressable>;
              })}
            </ScrollView>
            {filtered.some((restaurant) => (restaurant.deliveryEta?.max ?? 99) <= 30) && <><Text style={styles.referenceSectionLabel}>Fast delivery</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.fastRail}>
                {filtered.filter((restaurant) => (restaurant.deliveryEta?.max ?? 99) <= 30).slice(0, 4).map((restaurant, index) => (
                  <Pressable key={restaurant.id} onPress={() => router.push(`/restaurants/${restaurant.slug}`)} style={({ pressed }) => [styles.fastCard, pressed && styles.cardPressed]}>
                    <View style={styles.fastImageWrap}><Image source={normalizeImageSource(mealoraRestaurantImages[index % mealoraRestaurantImages.length])} style={styles.fastImage} />{restaurant.deliveryFeeMinor === 0 && <Text style={styles.fastOffer}>Free delivery</Text>}</View>
                    <View style={styles.fastBody}><Text style={styles.fastTitle} numberOfLines={1}>{restaurant.displayName}</Text><Text numberOfLines={1} style={styles.fastCuisine}>{restaurant.cuisines[0] ?? "Restaurant"}</Text><View style={styles.fastMetaRow}><MaterialCommunityIcons name="clock-outline" size={14} color="#526159" /><Text style={styles.fastMeta}>{restaurant.deliveryEta?.min ?? 20}-{restaurant.deliveryEta?.max ?? 30} min</Text><MaterialCommunityIcons name="chevron-right" size={17} color="#B74732" style={styles.fastArrow} /></View></View>
                  </Pressable>
                ))}
              </ScrollView></>}
            <View style={styles.spotlight}>
              <Image source={normalizeImageSource(mealoraFoodImage("spotlight"))} resizeMode="cover" style={styles.spotlightImage} />
              <View style={styles.spotlightScrim} />
              <View style={styles.spotlightCopy}>
                <Text style={styles.spotlightLabel}>Mealora picks</Text>
                <Text style={styles.spotlightTitle}>Fresh choices for every mood</Text>
                <Text style={styles.spotlightText}>Browse offers from restaurants delivering nearby</Text>
                <Pressable onPress={() => router.push("/offers")} style={styles.spotlightButton}><Text style={styles.spotlightButtonText}>Explore offers</Text><MaterialCommunityIcons name="arrow-right" size={15} color="#123D32" /></Pressable>
              </View>
            </View>
            <Text style={styles.referenceSectionLabel}>Explore Mealora</Text>
            <View style={styles.exploreRail}>{exploreTiles.map(([icon, title, route]) => <TactilePressable key={title} scaleTo={0.96} onPress={() => route === "/search" ? router.push({ pathname: "/search", params: { q: title === "Top picks" ? "popular" : title.toLowerCase() } }) : router.push(route as never)} style={styles.exploreTile}><View style={styles.exploreIconBubble}><MaterialCommunityIcons name={icon} size={24} color="#123D32" /></View><Text style={styles.exploreTitle}>{title}</Text></TactilePressable>)}</View>
            <View style={styles.restaurantSectionHeader}>
              <View>
                <Text style={styles.sectionEyebrow}>Nearby</Text>
                <Text style={styles.sectionTitle}>Restaurants near you</Text>
              </View>
              <Pressable onPress={() => router.push("/search")} style={styles.seeAllButton}>
                <Text style={styles.seeAll}>See all</Text>
                <MaterialCommunityIcons name="chevron-right" size={18} color="#B74732" />
              </Pressable>
            </View>
            <View style={styles.filterRow}>
              <Pressable onPress={() => setFilterSheetVisible(true)} style={[styles.filterChip, activeFilterCount > 0 && styles.filterChipActive]} accessibilityRole="button" accessibilityLabel="Open restaurant filters">
                <MaterialCommunityIcons name="tune-variant" size={14} color={activeFilterCount > 0 ? "#123D32" : "#68766E"} />
                <Text style={styles.filterChipText}>{activeFilterCount > 0 ? `Filters · ${activeFilterCount}` : "Filters"}</Text>
              </Pressable>
              <Pressable onPress={() => setSortMode((value) => value === "RELEVANCE" ? "FASTEST" : value === "FASTEST" ? "LOWEST_FEE" : "RELEVANCE")} style={styles.filterChip}>
                <MaterialCommunityIcons name="swap-vertical" size={14} color="#68766E" />
                <Text style={styles.filterChipText}>{sortMode === "FASTEST" ? "Fastest" : sortMode === "LOWEST_FEE" ? "Lowest fee" : "Relevance"}</Text>
              </Pressable>
              <Pressable onPress={() => setOpenOnly((value) => !value)} style={[styles.filterChip, openOnly && styles.filterChipActive]}>
                <MaterialCommunityIcons name="clock-outline" size={14} color={openOnly ? "#123D32" : "#68766E"} />
                <Text style={styles.filterChipText}>Open now</Text>
              </Pressable>
            </View>
            {preview && (
              <Pressable
                onPress={() => void loadRestaurants()}
                style={styles.notice}
              >
                <View style={styles.noticeCopy}>
                  <View style={styles.noticeDot} />
                  <Text style={styles.noticeText}>{error}</Text>
                </View>
                <Text style={styles.retry}>Reconnect</Text>
              </Pressable>
            )}
            {loading && (
              <ActivityIndicator color="#F7B08E" style={styles.loader} />
            )}
          </View>
        }
        renderItem={({ item, index }) => <RestaurantCard restaurant={item} imageIndex={index} />}
        ListEmptyComponent={
          !loading && !selectedCraving
            ? () => (
                <Text style={styles.empty}>
                  No restaurants match that search.
                </Text>
              )
            : undefined
        }
      />
      <Modal visible={filterSheetVisible} transparent animationType="slide" onRequestClose={() => setFilterSheetVisible(false)}>
        <View style={styles.filterBackdrop}>
          <View style={styles.filterSheet}>
            <View style={styles.filterSheetHeader}>
              <View><Text style={styles.filterSheetTitle}>Filter restaurants</Text><Text style={styles.filterSheetSubtitle}>Choose what matters for this order.</Text></View>
              <Pressable onPress={() => setFilterSheetVisible(false)} style={styles.filterClose} accessibilityLabel="Close filters"><MaterialCommunityIcons name="close" size={21} color="#123D32" /></Pressable>
            </View>
            <Text style={styles.filterLabel}>Dietary preference</Text>
            <View style={styles.filterOptionsRow}>
              {([["ALL", "All"], ["VEG", "Vegetarian"], ["NON_VEG", "Non-veg"], ["VEGAN", "Vegan"]] as const).map(([value, label]) => <Pressable key={value} onPress={() => setDietaryFilter(value)} style={[styles.filterOption, dietaryFilter === value && styles.filterOptionActive]}><Text style={[styles.filterOptionText, dietaryFilter === value && styles.filterOptionTextActive]}>{label}</Text></Pressable>)}
            </View>
            <Text style={styles.filterLabel}>Delivery preferences</Text>
            <Pressable onPress={() => setOpenOnly((value) => !value)} style={styles.filterToggle}><MaterialCommunityIcons name={openOnly ? "check-circle" : "circle-outline"} size={21} color={openOnly ? "#2F805B" : "#8A948D"} /><View style={styles.filterToggleCopy}><Text style={styles.filterToggleTitle}>Open now</Text><Text style={styles.filterToggleText}>Show restaurants currently accepting orders</Text></View></Pressable>
            <Pressable onPress={() => setFreeOnly((value) => !value)} style={styles.filterToggle}><MaterialCommunityIcons name={freeOnly ? "check-circle" : "circle-outline"} size={21} color={freeOnly ? "#2F805B" : "#8A948D"} /><View style={styles.filterToggleCopy}><Text style={styles.filterToggleTitle}>Free delivery</Text><Text style={styles.filterToggleText}>Only restaurants with no delivery fee</Text></View></Pressable>
            <Text style={styles.filterLabel}>Maximum delivery time</Text>
            <View style={styles.filterOptionsRow}>{([["ANY", "Any time"], ["30", "Under 30 min"], ["45", "Under 45 min"]] as const).map(([value, label]) => <Pressable key={value} onPress={() => setMaxDeliveryMinutes(value)} style={[styles.filterOption, maxDeliveryMinutes === value && styles.filterOptionActive]}><Text style={[styles.filterOptionText, maxDeliveryMinutes === value && styles.filterOptionTextActive]}>{label}</Text></Pressable>)}</View>
            <Text style={styles.filterLabel}>Sort by</Text>
            <View style={styles.filterOptionsRow}>{([["RELEVANCE", "Recommended"], ["FASTEST", "Fastest"], ["LOWEST_FEE", "Lowest fee"]] as const).map(([value, label]) => <Pressable key={value} onPress={() => setSortMode(value)} style={[styles.filterOption, sortMode === value && styles.filterOptionActive]}><Text style={[styles.filterOptionText, sortMode === value && styles.filterOptionTextActive]}>{label}</Text></Pressable>)}</View>
            <View style={styles.filterActions}><Pressable onPress={clearFilters} style={styles.clearFilterButton}><Text style={styles.clearFilterText}>Clear all</Text></Pressable><Pressable onPress={() => setFilterSheetVisible(false)} style={styles.applyFilterButton}><Text style={styles.applyFilterText}>Show restaurants</Text></Pressable></View>
          </View>
        </View>
      </Modal>
      {cartToast && <Animated.View pointerEvents="none" style={[styles.cartToast, { opacity: cartToastOpacity, transform: [{ translateY: cartToastTranslateY }] }]}><MaterialCommunityIcons name="check-circle" size={18} color="#C9EE62" /><Text style={styles.cartToastText}>{cartToast}</Text></Animated.View>}
      <BottomNav translateY={navTranslateY} />
    </View>
  );
}


function RestaurantCard({ restaurant, imageIndex }: { restaurant: PublicRestaurant; imageIndex: number }) {
  const [favorite, setFavorite] = useState(false);
  const favoriteScale = useRef(new Animated.Value(1)).current;
  useEffect(() => { void AsyncStorage.getItem(FAVORITES_KEY).then((value) => { const saved = value ? JSON.parse(value) as Array<{ slug: string }> : []; setFavorite(saved.some((item) => item.slug === restaurant.slug)); }).catch(() => undefined); }, [restaurant.slug]);
  const toggleFavorite = async () => { tapHaptic(); Animated.sequence([Animated.timing(favoriteScale, { toValue: 1.18, duration: 100, useNativeDriver: true }), Animated.spring(favoriteScale, { toValue: 1, friction: 5, tension: 220, useNativeDriver: true })]).start(); const value = await AsyncStorage.getItem(FAVORITES_KEY); const saved = value ? JSON.parse(value) as Array<{ slug: string; name: string; cuisine: string; imageUrl?: string }> : []; const next = favorite ? saved.filter((item) => item.slug !== restaurant.slug) : [...saved.filter((item) => item.slug !== restaurant.slug), { slug: restaurant.slug, name: restaurant.displayName, cuisine: restaurant.cuisines.join(" · "), imageUrl: mealoraRestaurantImages[imageIndex % mealoraRestaurantImages.length] }]; setFavorite(!favorite); await AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(next)); };
  const isOpen = restaurant.operationalStatus === "OPEN";
  return (
    <TactilePressable
      scaleTo={0.98}
      style={styles.card}
      onPress={() => router.push(`/restaurants/${restaurant.slug}`)}
    >
      <View style={styles.cardImage}>
        <Image
          source={normalizeImageSource(restaurant.coverImageUrl?.startsWith("http") ? restaurant.coverImageUrl : mealoraRestaurantImages[imageIndex % mealoraRestaurantImages.length])}
          style={[styles.cardCover, !isOpen && styles.cardCoverClosed]}
        />
        <View style={styles.rating}>
          <MaterialCommunityIcons name="star" size={13} color="#FFFDF8" />
          <Text style={styles.ratingText}>4.7</Text>
        </View>
        <AnimatedPressable onPress={(event) => { event.stopPropagation(); void toggleFavorite(); }} style={[styles.favorite, { transform: [{ scale: favoriteScale }] }]} accessibilityLabel={favorite ? "Remove favorite" : "Add favorite"}><MaterialCommunityIcons name={favorite ? "heart" : "heart-outline"} size={20} color="#B74732" /></AnimatedPressable>
      </View>
      <View style={styles.cardBody}>
        <View style={styles.nameRow}>
          <Text numberOfLines={1} style={styles.cardTitle}>{restaurant.displayName}</Text>
          <View style={styles.statusWrap}><View style={[styles.statusDot, !isOpen && styles.statusDotClosed]} /><Text style={[styles.status, !isOpen && styles.closed]}>{isOpen ? "Open" : "Closed"}</Text></View>
        </View>
        <Text numberOfLines={1} style={styles.cuisine}>
          {restaurant.cuisines.join(" · ") || "Restaurant"} ·{" "}
          {restaurant.addressSummary ?? restaurant.city ?? "Nearby"}
        </Text>
        <View style={styles.metaRow}>
          <View style={styles.metaItem}><MaterialCommunityIcons name="clock-outline" size={15} color="#526159" /><Text style={styles.meta}>{restaurant.deliveryEta ? `${restaurant.deliveryEta.min}-${restaurant.deliveryEta.max} min` : "Delivery"}</Text></View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}><MaterialCommunityIcons name="moped-outline" size={15} color="#526159" />{restaurant.deliveryFeeMinor === 0 ? <Text style={styles.freeDeliveryBadge}>Free delivery</Text> : <Text style={styles.meta}>{money(restaurant.deliveryFeeMinor)} delivery</Text>}</View>
        </View>
      </View>
    </TactilePressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F7F4EE" },
  list: { flex: 1 },
  stickySafeAreaGuard: { backgroundColor: "#F7F4EE", left: 0, position: "absolute", right: 0, top: 0, zIndex: 19 },
  stickySearchHeader: { backgroundColor: "#F7F4EE", borderBottomColor: "#E5DED2", borderBottomWidth: 1, left: 0, paddingHorizontal: 20, paddingBottom: 12, position: "absolute", right: 0, zIndex: 20 },
  content: { padding: 20, paddingBottom: 120, paddingTop: 12 },
  listHeaderFlow: { width: "100%" },
  topline: { alignItems: "center", flexDirection: "row", marginBottom: 8, marginTop: 12, minHeight: 52 },
  menuButton: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 10, borderWidth: 1, height: 40, justifyContent: "center", marginRight: 12, width: 40 },
  brandCopy: { flex: 1, justifyContent: "center" },
  brandGreeting: { color: "#526159", fontSize: 12, fontWeight: "500" },
  brandName: { color: "#123D32", fontSize: 19, fontWeight: "600", lineHeight: 22 },
  brandTagline: { color: "#68766E", fontSize: 11, fontWeight: "400", marginTop: 1 },
  headerActions: { alignItems: "center", flexDirection: "row", gap: 4 },
  headerIconButton: { alignItems: "center", borderRadius: 10, height: 40, justifyContent: "center", width: 40 },
  notificationDot: { alignItems: "center", backgroundColor: "#C65338", borderRadius: 8, height: 16, justifyContent: "center", position: "absolute", right: 1, top: 0, width: 16 },
  notificationText: { color: "#FFFDF8", fontSize: 9, fontWeight: "600" },
  locationStrip: { alignItems: "center", flexDirection: "row", marginBottom: 12, minHeight: 28, paddingLeft: 2 },
  locationStripText: { color: "#526159", flex: 1, fontSize: 12, fontWeight: "500", marginLeft: 6 },
  locationButton: { alignItems: "center", flexDirection: "row", flex: 1, minHeight: 54 },
  locationPin: {
    alignItems: "center",
    backgroundColor: "#DDEBCB",
    borderColor: "#C9EE62",
    borderRadius: 25,
    borderWidth: 1,
    height: 50,
    justifyContent: "center",
    marginRight: 10,
    width: 50,
  },
  pinShape: { alignItems: "center", backgroundColor: "#123D32", borderRadius: 10, height: 18, justifyContent: "center", transform: [{ rotate: "45deg" }], width: 18 },
  pinDot: { backgroundColor: "#F7F4EE", borderRadius: 4, height: 7, transform: [{ rotate: "-45deg" }], width: 7 },
  locationCopy: { flex: 1 },
  welcome: { color: "#14231D", fontSize: 14, fontWeight: "600", marginBottom: 4 },
  delivering: {
    color: "#819087",
    fontSize: 8,
    fontWeight: "600",
    },
  locationStrong: {
    color: "#14231D",
    fontSize: 13,
    fontWeight: "600",
    marginTop: 3,
  },
  avatar: {
    backgroundColor: "#123D32",
    borderColor: "#C9EE62",
    alignItems: "center",
    borderRadius: 25,
    borderWidth: 2,
    color: "#C9EE62",
    height: 50,
    justifyContent: "center",
    width: 50,
  },
  searchWrap: {
    alignItems: "center",
    backgroundColor: "#FFFDF8",
    borderColor: "#E5DED2",
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    height: 52,
    paddingHorizontal: 8,
  },
  searchInputButton: { alignItems: "center", flex: 1, flexDirection: "row", height: "100%", paddingHorizontal: 4 },
  searchIcon: { marginRight: 8 },
  searchPlaceholder: { color: "#68766E", flex: 1, flexShrink: 1, fontSize: 14, minWidth: 0 },
  search: { color: "#14231D", flex: 1, fontSize: 14, paddingVertical: 0 },
  searchAction: { alignItems: "center", backgroundColor: "#123D32", borderRadius: 9, flexDirection: "row", height: 38, justifyContent: "center", minWidth: 38, paddingHorizontal: 10 },
  searchFilterCount: { color: "#FFFDF8", fontSize: 11, fontWeight: "600", marginLeft: 5 },
  modeRow: { backgroundColor: "#EDE8DE", borderRadius: 12, flexDirection: "row", gap: 4, marginTop: 12, padding: 4 },
  modeActive: {
    alignItems: "center",
    backgroundColor: "#123D32",
    borderRadius: 8,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  mode: {
    alignItems: "center",
    borderRadius: 8,
    flex: 1,
    flexDirection: "row",
    gap: 6,
    justifyContent: "center",
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  modeIcon: { fontSize: 14, marginRight: 6 },
  modeActiveText: { color: "#FFFDF8", fontSize: 12, fontWeight: "600" },
  modeText: { color: "#526159", fontSize: 12, fontWeight: "500" },
  promoHero: {
    backgroundColor: "#173E32",
    borderRadius: 18,
    height: 184,
    marginTop: 8,
    overflow: "hidden",
    position: "relative",
  },
  promoCopy: { height: "100%", padding: 16, position: "relative", width: "78%", zIndex: 4 },
  promoLive: { alignItems: "center", alignSelf: "flex-start", backgroundColor: "rgba(255,253,248,0.16)", borderColor: "rgba(255,253,248,0.22)", borderRadius: 20, borderWidth: 1, flexDirection: "row", gap: 6, paddingHorizontal: 8, paddingVertical: 4 },
  promoLiveDot: { backgroundColor: "#C9EE62", borderRadius: 4, height: 8, width: 8 },
  promoLiveText: { color: "#FFFDF8", fontSize: 10, fontWeight: "600" },
  promoEyebrow: { color: "#D9E5DF", fontSize: 10, fontWeight: "500", marginTop: 8 },
  promoTitle: { color: "#FFFDF8", fontSize: 28, fontWeight: "600", lineHeight: 30, marginTop: 4 },
  promoSubtitle: { color: "#E8F0EB", fontSize: 11, lineHeight: 15, marginTop: 5, maxWidth: 180 },
  promoFooter: { alignItems: "center", bottom: 12, flexDirection: "row", gap: 9, left: 16, position: "absolute" },
  promoButton: { alignItems: "center", alignSelf: "flex-start", backgroundColor: "#FFFDF8", borderRadius: 9, flexDirection: "row", gap: 7, minHeight: 34, paddingHorizontal: 10, paddingVertical: 7 },
  promoButtonText: { color: "#123D32", fontSize: 11, fontWeight: "600" },
  promoMetaPill: { alignItems: "center", backgroundColor: "rgba(255,255,255,0.18)", borderColor: "rgba(255,255,255,0.24)", borderRadius: 999, borderWidth: 1, flexDirection: "row", gap: 5, paddingHorizontal: 8, paddingVertical: 6 },
  promoMeta: { color: "#FFFDF8", fontSize: 10, fontWeight: "600" },
  promoImage: { height: "100%", position: "absolute", width: "100%", zIndex: 1 },
  promoImageShade: { backgroundColor: "rgba(10,25,20,0.22)", bottom: 0, left: 0, position: "absolute", right: 0, top: 0, zIndex: 2 },
  promoImageShadeStrong: { backgroundColor: "rgba(10,35,27,0.72)", bottom: 0, left: 0, position: "absolute", top: 0, width: "72%", zIndex: 3 },
  promoDots: { bottom: 9, flexDirection: "row", gap: 5, justifyContent: "center", left: 0, position: "absolute", right: 0, zIndex: 5 },
  promoDot: { backgroundColor: "rgba(255,255,255,0.55)", borderRadius: 3, height: 5, width: 5 },
  promoDotActive: { backgroundColor: "#FFF", borderRadius: 3, height: 5, width: 14 },
  railTitle: { color: "#1F2A25", fontSize: 17, fontWeight: "600", marginTop: 16 },
  categoryRail: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    paddingRight: 4,
  },
  categoryTile: {
    alignItems: "center",
    backgroundColor: "transparent",
    borderColor: "transparent",
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 6,
    width: 60,
  },
  categoryTileActive: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2" },
  categoryImage: { borderRadius: 20, height: 40, width: 40 },
  categoryLabel: {
    color: "#14231D",
    fontSize: 10,
    fontWeight: "500",
    marginTop: 5,
  },
  cravingSection: { marginBottom: 12, marginTop: 20 },
  sectionRowCompact: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 10 },
  cravingTitle: { color: "#1F2A25", fontSize: 16, fontWeight: "600" },
  clearCraving: { color: "#B74732", fontSize: 11, fontWeight: "600" },
  foodRail: { gap: 12, paddingBottom: 4 },
  foodHomeCard: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 16, borderWidth: 1, overflow: "hidden", width: 168 },
  foodHomeImageWrap: { height: 108, position: "relative" },
  foodHomeImage: { backgroundColor: "#DDEBCB", height: "100%", width: "100%" },
  foodHomeCategoryBadge: { backgroundColor: "rgba(18,61,50,0.92)", borderRadius: 6, bottom: 8, left: 8, maxWidth: 112, paddingHorizontal: 8, paddingVertical: 5, position: "absolute" },
  foodHomeBody: { padding: 12 },
  foodHomeName: { color: "#14231D", fontSize: 14, fontWeight: "600" },
  foodHomeRestaurant: { color: "#68766E", fontSize: 11, marginTop: 4 },
  foodHomeMeta: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 12 },
  foodHomePrice: { color: "#123D32", fontSize: 14, fontWeight: "600" },
  foodHomeCategory: { color: "#FFFDF8", fontSize: 9, fontWeight: "600" },
  foodHomeAction: { alignItems: "center", backgroundColor: "#EDE8DE", borderRadius: 10, height: 28, justifyContent: "center", width: 28 },
  cravingEmpty: { color: "#68766E", fontSize: 12, paddingVertical: 12 },
  inlineEmpty: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 12, borderWidth: 1, flexDirection: "row", gap: 10, padding: 16 },
  popularRail: { gap: 10, paddingBottom: 4 },
  popularCard: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 14, borderWidth: 1, overflow: "hidden", width: 148 },
  popularImageWrap: { height: 96, position: "relative" },
  popularImage: { height: "100%", width: "100%" },
  popularBadge: { backgroundColor: "rgba(18,61,50,0.92)", borderRadius: 6, color: "#FFFDF8", fontSize: 9, fontWeight: "500", left: 7, paddingHorizontal: 7, paddingVertical: 4, position: "absolute", top: 7 },
  popularBody: { minHeight: 102, padding: 10 },
  popularAdd: { alignItems: "center", backgroundColor: "#DDEBCB", borderRadius: 999, minHeight: 28, justifyContent: "center", paddingHorizontal: 8 },
  popularAddText: { color: "#123D32", fontSize: 10, fontWeight: "600" },
  popularQuantityControl: { alignItems: "center", flexDirection: "row", gap: 4 },
  popularQuantityButton: { alignItems: "center", backgroundColor: "#DDEBCB", borderRadius: 10, height: 24, justifyContent: "center", width: 24 },
  popularQuantityButtonText: { color: "#123D32", fontSize: 15, fontWeight: "700", lineHeight: 17 },
  popularQuantity: { color: "#123D32", fontSize: 11, fontWeight: "700", minWidth: 12, textAlign: "center" },
  popularTitle: { color: "#1F2A25", fontSize: 14, fontWeight: "600" },
  popularCopy: { color: "#68766E", fontSize: 10, lineHeight: 14, marginTop: 4, minHeight: 28 },
  popularFooter: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 8 },
  popularPrice: { color: "#123D32", fontSize: 16, fontWeight: "600" },
  popularAction: { alignItems: "center", backgroundColor: "#EDE8DE", borderRadius: 10, height: 30, justifyContent: "center", width: 30 },
  cartToast: { alignItems: "center", backgroundColor: "#123D32", borderRadius: 14, bottom: 92, flexDirection: "row", gap: 8, left: 20, paddingHorizontal: 14, paddingVertical: 11, position: "absolute", right: 20, shadowColor: "#18372C", shadowOffset: { width: 0, height: 5 }, shadowOpacity: 0.18, shadowRadius: 10, elevation: 4, zIndex: 30 },
  cartToastText: { color: "#FFFDF8", flex: 1, fontSize: 12, fontWeight: "600" },
  referenceSectionLabel: { color: "#1F2A25", fontSize: 17, fontWeight: "600", marginTop: 32, marginBottom: 12 },
  fastRail: { gap: 12, paddingBottom: 4 },
  fastCard: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 16, borderWidth: 1, overflow: "hidden", width: 160 },
  fastImageWrap: { height: 100, position: "relative" },
  fastImage: { height: "100%", width: "100%" },
  fastOffer: { backgroundColor: "rgba(18,61,50,0.92)", borderRadius: 6, bottom: 8, color: "#FFFDF8", fontSize: 9, fontWeight: "500", left: 8, paddingHorizontal: 7, paddingVertical: 5, position: "absolute" },
  fastBody: { padding: 12 },
  fastTitle: { color: "#1F2A25", fontSize: 14, fontWeight: "600" },
  fastCuisine: { color: "#68766E", fontSize: 10, marginTop: 4 },
  fastMetaRow: { alignItems: "center", flexDirection: "row", marginTop: 10 },
  fastMeta: { color: "#526159", fontSize: 11, fontWeight: "500", marginLeft: 5 },
  fastArrow: { marginLeft: "auto" },
  spotlight: { borderRadius: 18, marginBottom: 8, marginTop: 16, minHeight: 164, overflow: "hidden", position: "relative" },
  spotlightCopy: { padding: 18, position: "relative", zIndex: 2 },
  spotlightLabel: { color: "#C9EE62", fontSize: 11, fontWeight: "600" },
  spotlightTitle: { color: "#FFFDF8", fontSize: 20, fontWeight: "700", lineHeight: 24, marginTop: 8, maxWidth: 220 },
  spotlightText: { color: "rgba(255, 253, 248, 0.86)", fontSize: 11, lineHeight: 16, marginTop: 6, maxWidth: 230 },
  spotlightButton: { alignItems: "center", alignSelf: "flex-start", backgroundColor: "#C9EE62", borderRadius: 10, flexDirection: "row", gap: 7, marginTop: 14, paddingHorizontal: 12, paddingVertical: 9 },
  spotlightButtonText: { color: "#123D32", fontSize: 11, fontWeight: "600" },
  spotlightImage: { ...StyleSheet.absoluteFill, height: undefined, width: undefined },
  spotlightScrim: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(18, 61, 50, 0.78)" },
  exploreRail: { flexDirection: "row", gap: 8, marginBottom: 8 },
  exploreTile: { ...shadows.card, alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 14, borderWidth: 1, flex: 1, minHeight: 92, justifyContent: "center", paddingVertical: 12 },
  exploreIconBubble: { alignItems: "center", backgroundColor: "#F0ECE4", borderRadius: 10, height: 40, justifyContent: "center", width: 40 },
  exploreTitle: { color: "#1F2A25", fontSize: 11, fontWeight: "500", marginTop: 8 },
  sectionRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    marginTop: 32,
  },
  inlineAction: { alignItems: "center", flexDirection: "row" },
  restaurantSectionHeader: { alignItems: "flex-end", flexDirection: "row", justifyContent: "space-between", marginBottom: 12, marginTop: 32 },
  sectionEyebrow: { color: "#68766E", fontSize: 11, fontWeight: "500", marginBottom: 4 },
  sectionTitle: { color: "#1F2A25", fontSize: 21, fontWeight: "600" },
  seeAllButton: { alignItems: "center", flexDirection: "row", paddingBottom: 1 },
  seeAll: { color: "#B74732", fontSize: 12, fontWeight: "600" },
  filterRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  filterChip: {
    alignItems: "center",
    backgroundColor: "#FFFDF8",
    borderColor: "#E5DED2",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  filterChipText: { color: "#68766E", fontSize: 11, fontWeight: "500", marginLeft: 5 },
  filterChipActive: { backgroundColor: "#DDEBCB", borderColor: "#123D32" },
  cravingResultsPage: { paddingBottom: 24 },
  cravingResultsTopRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  cravingBackButton: { alignItems: "center", flexDirection: "row", gap: 7 },
  cravingBackText: { color: "#123D32", fontSize: 14, fontWeight: "600" },
  cravingResultCount: { color: "#68766E", fontSize: 12, fontWeight: "500" },
  cravingResultsEyebrow: { color: "#68766E", fontSize: 11, fontWeight: "500" },
  cravingResultsTitle: { color: "#14231D", fontSize: 30, fontWeight: "600", marginTop: 7 },
  cravingResultsSubtitle: { color: "#68766E", fontSize: 13, marginTop: 5 },
  cravingProductCard: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 19, borderWidth: 1, flexDirection: "row", marginTop: 15, overflow: "hidden" },
  cravingProductImage: { backgroundColor: "#E5F2EB", height: 142, width: 135 },
  cravingProductBody: { flex: 1, padding: 13 },
  cravingProductTop: { alignItems: "flex-start", flexDirection: "row" },
  cravingProductCopy: { flex: 1, paddingRight: 7 },
  cravingProductName: { color: "#14231D", fontSize: 15, fontWeight: "600" },
  cravingProductRestaurant: { color: "#B74732", fontSize: 11, fontWeight: "600", marginTop: 4 },
  cravingProductPrice: { color: "#123D32", fontSize: 15, fontWeight: "600" },
  cravingProductDescription: { color: "#68766E", fontSize: 11, lineHeight: 16, marginTop: 9 },
  cravingProductMeta: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 11 },
  cravingProductCategory: { color: "#68766E", flex: 1, fontSize: 10, fontWeight: "500" },
  cravingProductDelivery: { alignItems: "center", flexDirection: "row" },
  cravingProductDeliveryText: { color: "#2F805B", fontSize: 10, fontWeight: "600", marginLeft: 3 },
  cravingResultsEmpty: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 18, borderWidth: 1, marginTop: 28, padding: 28 },
  cravingEmptyTitle: { color: "#14231D", fontSize: 17, fontWeight: "600", marginTop: 12 },
  cravingEmptyCopy: { color: "#68766E", fontSize: 12, marginTop: 5, textAlign: "center" },
  filterBackdrop: { backgroundColor: "rgba(10, 24, 18, 0.42)", flex: 1, justifyContent: "flex-end" },
  filterSheet: { backgroundColor: "#F7F4EE", borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, paddingBottom: 30 },
  filterSheetHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  filterSheetTitle: { color: "#14231D", fontSize: 22, fontWeight: "600" },
  filterSheetSubtitle: { color: "#68766E", fontSize: 12, marginTop: 4 },
  filterClose: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 20, borderWidth: 1, height: 40, justifyContent: "center", width: 40 },
  filterLabel: { color: "#14231D", fontSize: 13, fontWeight: "600", marginBottom: 10, marginTop: 22 },
  filterOptionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterOption: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 13, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  filterOptionActive: { backgroundColor: "#123D32", borderColor: "#123D32" },
  filterOptionText: { color: "#68766E", fontSize: 11, fontWeight: "600" },
  filterOptionTextActive: { color: "#C9EE62" },
  filterToggle: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 14, borderWidth: 1, flexDirection: "row", marginBottom: 8, padding: 12 },
  filterToggleCopy: { flex: 1, marginLeft: 10 },
  filterToggleTitle: { color: "#14231D", fontSize: 13, fontWeight: "600" },
  filterToggleText: { color: "#68766E", fontSize: 11, marginTop: 3 },
  filterActions: { alignItems: "center", flexDirection: "row", gap: 10, marginTop: 26 },
  clearFilterButton: { alignItems: "center", borderColor: "#123D32", borderRadius: 14, borderWidth: 1, paddingVertical: 14, width: 100 },
  clearFilterText: { color: "#123D32", fontSize: 12, fontWeight: "600" },
  applyFilterButton: { alignItems: "center", backgroundColor: "#B74732", borderRadius: 14, flex: 1, paddingVertical: 14 },
  applyFilterText: { color: "#FFFDF8", fontSize: 13, fontWeight: "600" },
  notice: {
    alignItems: "center",
    backgroundColor: "#DDEBCB",
    borderColor: "#C9EE62",
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  noticeCopy: { alignItems: "center", flex: 1, flexDirection: "row" },
  noticeDot: { backgroundColor: "#B74732", borderRadius: 4, height: 8, marginRight: 8, width: 8 },
  noticeText: { color: "#123D32", flex: 1, fontSize: 11, fontWeight: "500", lineHeight: 15 },
  retry: { color: "#123D32", fontSize: 11, fontWeight: "600", marginLeft: 10 },
  loader: { marginVertical: 14 },
  cardRow: { gap: 12 },
  card: {
    ...shadows.card,
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderRadius: radii.lg,
    borderWidth: 1,
    marginBottom: 16,
    overflow: "hidden",
  },
  cardPressed: { opacity: 0.88 },
  cardImage: {
    alignItems: "center",
    backgroundColor: "#E5F2EB",
    height: 176,
    justifyContent: "center",
  },
  cardCover: {
    height: "100%",
    opacity: 1,
    position: "absolute",
    width: "100%",
  },
  cardCoverClosed: { opacity: 0.65 },
  logoBadge: {
    alignItems: "center",
    backgroundColor: "#123D32",
    borderRadius: 22,
    justifyContent: "center",
    padding: 6,
  },
  cardLogo: { borderRadius: 18, height: 52, width: 52 },
  remoteLogo: { borderRadius: 18, height: 52, width: 52 },
  rating: {
    alignItems: "center",
    backgroundColor: "rgba(18,61,50,0.92)",
    borderRadius: 7,
    bottom: 10,
    flexDirection: "row",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
    position: "absolute",
    right: 10,
  },
  ratingInner: { alignItems: "center", flexDirection: "row", gap: 3 },
  ratingText: { color: "#FFFDF8", fontSize: 11, fontWeight: "600" },
  favorite: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 9, borderWidth: 1, height: 36, justifyContent: "center", position: "absolute", right: 10, top: 10, width: 36 },
  favoriteText: { color: "#B74732", fontSize: 21, lineHeight: 23 },
  cardBody: { minHeight: 128, paddingHorizontal: 16, paddingVertical: 16 },
  nameRow: { alignItems: "center", flexDirection: "row" },
  cardTitle: { color: colors.ink, flex: 1, flexShrink: 1, fontSize: 18, fontWeight: "600" },
  statusWrap: { alignItems: "center", flexDirection: "row", marginLeft: 8 },
  statusDot: { backgroundColor: "#2F805B", borderRadius: 4, height: 7, marginRight: 5, width: 7 },
  statusDotClosed: { backgroundColor: "#B74732" },
  status: {
    color: "#123D32",
    fontSize: 11,
    fontWeight: "500",
  },
  closed: { color: "#C65338" },
  cuisine: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 6, minHeight: 28 },
  metaRow: { alignItems: "center", flexDirection: "row", marginTop: 12 },
  metaItem: { alignItems: "center", flexDirection: "row" },
  metaDivider: { backgroundColor: "#D8D2C8", height: 14, marginHorizontal: 10, width: 1 },
  meta: { color: "#526159", fontSize: 12, fontWeight: "500", marginLeft: 5 },
  freeDeliveryBadge: { backgroundColor: colors.greenSoft, borderRadius: radii.sm, color: colors.green, fontSize: 11, fontWeight: "600", marginLeft: 5, paddingHorizontal: 7, paddingVertical: 4 },
  empty: {
    color: "#68766E",
    fontSize: 15,
    paddingVertical: 30,
    textAlign: "center",
  },
});


