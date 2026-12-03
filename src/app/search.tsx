import { StatusBar } from "expo-status-bar";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { BottomNav } from "../components/BottomNav";
import { getRestaurantMenu, listRestaurants, type PublicMenuItem, type PublicRestaurant } from "../services/restaurant-api";
import { colors, radii, shadows, spacing } from "../theme";
import { normalizeImageSource } from "../utils/image-source";

const RECENT_KEY = "mealora.recent.searches";
const fallbackImages = [
  "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1579684947550-22e945225d9a?auto=format&fit=crop&w=900&q=82",
  "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=82",
];
const filters = [["ALL", "All"], ["OPEN", "Open now"], ["FREE", "Free delivery"], ["FASTEST", "Fastest"]] as const;
type FoodSearchResult = { item: PublicMenuItem; restaurant: PublicRestaurant; category: string };

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(typeof params.q === "string" ? params.q : "");
  const [restaurants, setRestaurants] = useState<PublicRestaurant[]>([]);
  const [foods, setFoods] = useState<FoodSearchResult[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [filter, setFilter] = useState<(typeof filters)[number][0]>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDiscovery = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const nextRestaurants = await listRestaurants();
      setRestaurants(nextRestaurants);
      const menuResults = await Promise.all(nextRestaurants.map(async (restaurant) => {
        try {
          const menu = await getRestaurantMenu(restaurant.slug);
          return menu.categories.flatMap((category) => category.items.map((item) => ({ item, restaurant, category: category.name })));
        } catch {
          return [] as FoodSearchResult[];
        }
      }));
      setFoods(menuResults.flat());
    } catch {
      setError("Restaurants and dishes could not be loaded. Try again shortly.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void AsyncStorage.getItem(RECENT_KEY).then((value) => { if (value) setRecent(JSON.parse(value) as string[]); }).catch(() => undefined);
  }, []);
  useFocusEffect(useCallback(() => {
    void loadDiscovery();
  }, [loadDiscovery]));

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matches = restaurants.filter((restaurant) => !needle || `${restaurant.displayName} ${restaurant.cuisines.join(" ")} ${restaurant.locality ?? ""} ${restaurant.city ?? ""}`.toLowerCase().includes(needle));
    const filtered = filter === "OPEN" ? matches.filter((restaurant) => restaurant.operationalStatus === "OPEN") : filter === "FREE" ? matches.filter((restaurant) => restaurant.deliveryFeeMinor === 0) : matches;
    return filter === "FASTEST" ? [...filtered].sort((a, b) => (a.deliveryEta?.max ?? 999) - (b.deliveryEta?.max ?? 999)) : filtered;
  }, [restaurants, query, filter]);
  const foodResults = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const broadFoodTerms: Record<string, string[]> = {
      food: [], foods: [], dish: [], dishes: [], meal: [], meals: [],
      popular: [], "top picks": [], top: [], picks: [], bestseller: [],
      healthy: ["healthy", "salad", "bowl", "quinoa", "vegan", "greens"],
      gourmet: ["gourmet", "biryani", "tikka", "pizza", "burger"],
    };
    const available = foods.filter(({ item }) => item.available);
    const broadTerms = broadFoodTerms[needle];
    const matches = needle
      ? available.filter(({ item, restaurant, category }) => broadTerms ? (broadTerms.length === 0 || broadTerms.some((term) => `${item.name} ${item.description ?? ""} ${item.dietaryType} ${category} ${restaurant.displayName} ${restaurant.cuisines.join(" ")}`.toLowerCase().includes(term))) : `${item.name} ${item.description ?? ""} ${item.dietaryType} ${category} ${restaurant.displayName} ${restaurant.cuisines.join(" ")}`.toLowerCase().includes(needle))
      : available;
    const filtered = filter === "OPEN" ? matches.filter(({ restaurant }) => restaurant.operationalStatus === "OPEN") : filter === "FREE" ? matches.filter(({ restaurant }) => restaurant.deliveryFeeMinor === 0) : matches;
    return filtered.slice(0, needle ? 30 : 6);
  }, [foods, query, filter]);
  const nearbyRestaurants = useMemo(() => {
    if (!query.trim()) return results;
    const matchingIds = new Set(results.map((restaurant) => restaurant.id));
    return [...results, ...restaurants.filter((restaurant) => !matchingIds.has(restaurant.id))].slice(0, 3);
  }, [query, restaurants, results]);

  const saveSearch = async (value: string) => {
    const normalized = value.trim();
    if (!normalized) return;
    const next = [normalized, ...recent.filter((item) => item.toLowerCase() !== normalized.toLowerCase())].slice(0, 5);
    setRecent(next);
    await AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next));
  };
  const reload = () => { void loadDiscovery(); };

  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>DISCOVER MEALORA</Text>
      <View style={styles.headingRow}><View><Text style={styles.title}>Find your next meal</Text><Text style={styles.subtitle}>Search restaurants, cuisines, and dishes nearby.</Text></View></View>
      <View style={styles.searchBox}><Text style={styles.searchIcon}>⌕</Text><TextInput autoFocus value={query} onChangeText={setQuery} onSubmitEditing={() => void saveSearch(query)} returnKeyType="search" placeholder="Search food, restaurants or cuisines" placeholderTextColor={colors.muted} style={styles.input} /><Pressable accessibilityLabel="Clear search" onPress={() => setQuery("")} hitSlop={10}><Text style={styles.clear}>{query ? "×" : ""}</Text></Pressable></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRail}>{filters.map(([value, label]) => <Pressable key={value} onPress={() => setFilter(value)} style={[styles.filterChip, filter === value && styles.filterChipActive]}><Text style={[styles.filterChipText, filter === value && styles.filterChipTextActive]}>{label}</Text></Pressable>)}</ScrollView>
      {query.length === 0 && recent.length > 0 && <View style={styles.section}><View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent searches</Text><Pressable onPress={() => { setRecent([]); void AsyncStorage.removeItem(RECENT_KEY); }}><Text style={styles.clearRecent}>Clear</Text></Pressable></View><View style={styles.chips}>{recent.map((item) => <Pressable key={item} onPress={() => setQuery(item)} style={styles.chip}><Text style={styles.chipIcon}>↗</Text><Text style={styles.chipText}>{item}</Text></Pressable>)}</View></View>}
      {query.length === 0 && <View style={styles.section}><Text style={styles.sectionTitle}>Popular right now</Text><View style={styles.chips}>{["Pizza", "Burgers", "Biryani", "Healthy", "Cafés"].map((item) => <Pressable key={item} onPress={() => setQuery(item)} style={[styles.chip, styles.popularChip]}><Text style={styles.chipText}>{item}</Text></Pressable>)}</View></View>}
      <View style={styles.resultsHeader}><Text style={styles.sectionTitle}>{query ? `Results for “${query}”` : "Restaurants near you"}</Text>{query && <Text style={styles.count}>{foodResults.length + nearbyRestaurants.length} found</Text>}</View>
      {loading ? <ActivityIndicator color={colors.coral} style={styles.loader} /> : error ? <View style={styles.errorCard}><Text style={styles.errorTitle}>We couldn’t load discovery</Text><Text style={styles.errorCopy}>{error}</Text><Pressable onPress={reload} style={styles.retry}><Text style={styles.retryText}>Try again</Text></Pressable></View> : foodResults.length === 0 && nearbyRestaurants.length === 0 ? <View style={styles.empty}><Text style={styles.emptyIcon}>⌕</Text><Text style={styles.emptyTitle}>No matches yet</Text><Text style={styles.emptyCopy}>Try another restaurant, dish, or cuisine.</Text></View> : <>{foodResults.length > 0 && <><Text style={styles.resultGroupTitle}>{query ? "Dishes you can order" : "Popular dishes"}</Text>{foodResults.map(({ item, restaurant, category }, index) => <Pressable key={`${restaurant.id}-${item.id}`} onPress={() => { void saveSearch(query); router.push(`/restaurants/${restaurant.slug}`); }} style={({ pressed }) => [styles.foodCard, pressed && styles.cardPressed]}><Image source={normalizeImageSource(item.imageUrl?.startsWith("http") ? item.imageUrl : fallbackImages[index % fallbackImages.length])} style={styles.foodImage} /><View style={styles.foodBody}><Text style={styles.foodName}>{item.name}</Text><Text style={styles.foodRestaurant}>{restaurant.displayName} · {category}</Text><Text style={styles.foodDescription}>{item.description ?? "Freshly prepared and available to order."}</Text><Text style={styles.foodPrice}>₹{Math.round(item.priceMinor / 100)} · {item.dietaryType === "VEG" || item.dietaryType === "VEGAN" ? "Vegetarian" : item.dietaryType}</Text></View></Pressable>)}</>}{nearbyRestaurants.length > 0 && <><Text style={styles.resultGroupTitle}>{query ? "Nearby restaurants" : "Restaurants near you"}</Text>{nearbyRestaurants.map((restaurant, index) => <Pressable key={restaurant.id} onPress={() => { void saveSearch(query); router.push(`/restaurants/${restaurant.slug}`); }} style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}><Image source={normalizeImageSource(restaurant.coverImageUrl?.startsWith("http") ? restaurant.coverImageUrl : fallbackImages[index % fallbackImages.length])} style={styles.image} /><View style={styles.cardBody}><View style={styles.cardTitleRow}><Text style={styles.cardTitle}>{restaurant.displayName}</Text><View style={styles.rating}><Text style={styles.ratingText}>★ 4.7</Text></View></View><Text style={styles.muted}>{restaurant.cuisines.join(" · ") || "Restaurant"}</Text><Text style={styles.muted}>{restaurant.deliveryEta ? `${restaurant.deliveryEta.min}-${restaurant.deliveryEta.max} min` : "Delivery"} · {restaurant.deliveryFeeMinor === 0 ? "Free delivery" : `₹${Math.round(restaurant.deliveryFeeMinor / 100)} delivery`}</Text><Text style={styles.location}>{restaurant.locality ?? restaurant.city ?? "Nearby"}</Text></View></Pressable>)}</>}</>}
    </ScrollView>
    <BottomNav />
  </View>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.canvas, flex: 1 }, content: { padding: spacing.xl, paddingBottom: 140, paddingTop: 52 }, eyebrow: { color: colors.coral, fontSize: 11, fontWeight: "900", letterSpacing: 1.8 }, headingRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: spacing.sm }, title: { color: colors.ink, fontSize: 30, fontWeight: "900", lineHeight: 36, maxWidth: 280 }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 5, maxWidth: 280 }, spark: { color: colors.yellow, fontSize: 38, marginRight: 8 }, searchBox: { ...shadows.card, alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, flexDirection: "row", height: 56, marginTop: 20, paddingHorizontal: 15 }, searchIcon: { color: colors.coral, fontSize: 27, marginRight: 8 }, input: { color: colors.ink, flex: 1, fontSize: 14, paddingVertical: 0 }, clear: { color: colors.coral, fontSize: 25, fontWeight: "600", width: 22 }, filterRail: { gap: 8, marginTop: 12, paddingRight: 4 }, filterChip: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.pill, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 8 }, filterChipActive: { backgroundColor: colors.green, borderColor: colors.green }, filterChipText: { color: colors.muted, fontSize: 11, fontWeight: "800" }, filterChipTextActive: { color: colors.yellow }, section: { marginTop: 25 }, sectionHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" }, sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: "900" }, clearRecent: { color: colors.coral, fontSize: 12, fontWeight: "800" }, chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 }, chip: { alignItems: "center", backgroundColor: colors.greenSoft, borderRadius: radii.pill, flexDirection: "row", paddingHorizontal: 13, paddingVertical: 9 }, popularChip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }, chipIcon: { color: colors.green, fontSize: 12, marginRight: 5 }, chipText: { color: colors.green, fontSize: 12, fontWeight: "800" }, resultsHeader: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 29 }, count: { color: colors.muted, fontSize: 12 }, loader: { marginTop: 50 }, card: { ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, marginTop: 14, overflow: "hidden" }, cardPressed: { opacity: 0.82 }, image: { backgroundColor: colors.greenSoft, height: 142, width: "100%" }, cardBody: { padding: 15 }, cardTitleRow: { alignItems: "center", flexDirection: "row" }, cardTitle: { color: colors.ink, flex: 1, fontSize: 17, fontWeight: "900" }, rating: { backgroundColor: colors.green, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 5 }, ratingText: { color: colors.surface, fontSize: 10, fontWeight: "900" }, muted: { color: colors.muted, fontSize: 12, marginTop: 6 }, location: { color: colors.green, fontSize: 12, fontWeight: "700", marginTop: 8 }, empty: { alignItems: "center", marginTop: 65, paddingHorizontal: 20 }, emptyIcon: { alignItems: "center", backgroundColor: colors.peach, borderRadius: 30, color: colors.coral, fontSize: 30, height: 60, paddingTop: 10, textAlign: "center", width: 60 }, emptyTitle: { color: colors.ink, fontSize: 19, fontWeight: "900", marginTop: 16 }, emptyCopy: { color: colors.muted, fontSize: 13, marginTop: 6, textAlign: "center" }, errorCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, marginTop: 18, padding: 18 }, errorTitle: { color: colors.ink, fontSize: 16, fontWeight: "900" }, errorCopy: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 6 }, retry: { alignSelf: "flex-start", backgroundColor: colors.coral, borderRadius: radii.md, marginTop: 14, paddingHorizontal: 16, paddingVertical: 10 }, retryText: { color: colors.surface, fontSize: 12, fontWeight: "900" },
  resultGroupTitle: { color: colors.ink, fontSize: 15, fontWeight: "900", marginTop: 24 }, foodCard: { ...shadows.card, alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, flexDirection: "row", marginTop: 12, overflow: "hidden" }, foodImage: { backgroundColor: colors.greenSoft, height: 100, width: 104 }, foodBody: { flex: 1, padding: 12 }, foodName: { color: colors.ink, fontSize: 15, fontWeight: "900" }, foodRestaurant: { color: colors.coral, fontSize: 11, fontWeight: "800", marginTop: 4 }, foodDescription: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 5 }, foodPrice: { color: colors.green, fontSize: 12, fontWeight: "900", marginTop: 7 },
});
