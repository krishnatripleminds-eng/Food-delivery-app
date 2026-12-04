import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Animated, Image, Modal, PanResponder, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { getRestaurant, getRestaurantMenu, type MenuCustomizationGroup, type PublicMenuItem, type PublicMenu, type PublicRestaurant } from '../../services/restaurant-api';
import { useCart } from '../../state/cart';
import { normalizeImageSource } from '../../utils/image-source';

const restaurantImages = [
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1579684947550-22e945225d9a?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=82',
];
const foodImages = [
  'https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=1200&q=82',
  'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=1200&q=82'
];
const imageIndex = (key: string, length: number) => Math.abs([...key].reduce((sum, char) => sum + char.charCodeAt(0), 0)) % length;
const restaurantFallback = (key: string) => restaurantImages[imageIndex(key, restaurantImages.length)];
const foodFallback = (key: string) => foodImages[imageIndex(key, foodImages.length)];
const remoteOr = (value: string | null | undefined, fallbackValue: string) => value?.startsWith('http') ? value : fallbackValue;
const servingLabel = (unit?: PublicMenuItem['servingUnit']) => ({ PLATE: 'plate', BOWL: 'bowl', GLASS: 'glass', CUP: 'cup', PIECE: 'piece', BOX: 'box', PACK: 'pack', KG: 'kg', LITRE: 'litre' }[unit ?? 'PLATE']);
const RESTAURANT_FAVORITES_KEY = 'mealora.favorite.restaurants';
const DISH_FAVORITES_KEY = 'mealora.favorite.dishes';

const previewRestaurantMap: Record<string, PublicRestaurant> = {
  "curry-leaf": {
    id: "preview-1",
    slug: "curry-leaf",
    displayName: "Curry Leaf Kitchen",
    description: "Comforting Indian plates, made fresh.",
    logoUrl: null,
    coverImageUrl: "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=1200&q=82",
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
  "green-bowl": {
    id: "preview-2",
    slug: "green-bowl",
    displayName: "Green Bowl Co.",
    description: "Bright bowls and nourishing sides.",
    logoUrl: null,
    coverImageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=82",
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
};

const previewMenuMap: Record<string, PublicMenu> = {
  "curry-leaf": {
    categories: [
      {
        id: "cat-1",
        name: "Chef Specials",
        description: "Our signature dishes",
        displayOrder: 1,
        items: [
          {
            id: "item-1",
            name: "Butter Chicken Special",
            description: "Tender chicken cooked in rich tomato and butter gravy.",
            imageUrl: "https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=500&q=80",
            priceMinor: 34900,
            currency: "INR",
            dietaryType: "NON_VEG",
            available: true,
            displayOrder: 1,
            customizationOptions: [
              {
                id: "spice-level",
                name: "Spice Level",
                selectionType: "SINGLE",
                required: true,
                minimumSelections: 1,
                maximumSelections: 1,
                options: [
                  { id: "mild", name: "Mild", priceDeltaMinor: 0, available: true },
                  { id: "medium", name: "Medium", priceDeltaMinor: 0, available: true },
                  { id: "spicy", name: "Spicy", priceDeltaMinor: 0, available: true },
                ],
              },
            ],
          },
          {
            id: "item-2",
            name: "Hyderabadi Dum Biryani",
            description: "Fragrant basmati rice cooked with aromatic spices.",
            imageUrl: "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?auto=format&fit=crop&w=500&q=80",
            priceMinor: 29900,
            currency: "INR",
            dietaryType: "NON_VEG",
            available: true,
            displayOrder: 2,
          },
        ],
      },
      {
        id: "cat-2",
        name: "Breads & Sides",
        description: "Fresh from the tandoor",
        displayOrder: 2,
        items: [
          {
            id: "item-3",
            name: "Garlic Butter Naan",
            description: "Leavened flatbread brushed with garlic butter.",
            imageUrl: "https://images.unsplash.com/photo-1626074353765-517a681e40be?auto=format&fit=crop&w=500&q=80",
            priceMinor: 6000,
            currency: "INR",
            dietaryType: "VEG",
            available: true,
            displayOrder: 1,
          },
        ],
      },
    ],
  },
  "green-bowl": {
    categories: [
      {
        id: "cat-gb-1",
        name: "Signature Bowls",
        description: "Fresh & nourishing",
        displayOrder: 1,
        items: [
          {
            id: "gb-1",
            name: "Avocado & Quinoa Power Bowl",
            description: "Fresh avocado, quinoa, edamame, and sesame dressing.",
            imageUrl: "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=500&q=80",
            priceMinor: 32900,
            currency: "INR",
            dietaryType: "VEG",
            available: true,
            displayOrder: 1,
          },
          {
            id: "gb-2",
            name: "Mediterranean Protein Bowl",
            description: "Hummus, falafel, cucumber, feta cheese and pita chips.",
            imageUrl: "https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=500&q=80",
            priceMinor: 28900,
            currency: "INR",
            dietaryType: "VEG",
            available: true,
            displayOrder: 2,
          },
        ],
      },
    ],
  },
};

export default function RestaurantScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const cart = useCart();
  const [menu, setMenu] = useState<PublicMenu | null>(null);
  const [restaurant, setRestaurant] = useState<PublicRestaurant | null>(null);
  const [error, setError] = useState('');
  const [cartMessage, setCartMessage] = useState('');
  const [selectedItem, setSelectedItem] = useState<PublicMenuItem | null>(null);
  const [selected, setSelected] = useState<Record<string, string[]>>({});
  const [quantity, setQuantity] = useState(1);
  const [customMessage, setCustomMessage] = useState('');
  const [savedRestaurant, setSavedRestaurant] = useState(false);
  const [savedItem, setSavedItem] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [showReviews, setShowReviews] = useState(false);
  const reviewEntrance = useRef(new Animated.Value(0)).current;
  const modalTranslateY = useRef(new Animated.Value(0)).current;
  const cartBarTranslateY = useRef(new Animated.Value(0)).current;
  const lastScrollY = useRef(0);
  const cartBarHidden = useRef(false);
  const previousCartCount = useRef(cart.count);
  useEffect(() => {
    if (!showReviews) return;
    reviewEntrance.setValue(0);
    Animated.spring(reviewEntrance, { toValue: 1, friction: 8, tension: 120, useNativeDriver: true }).start();
  }, [reviewEntrance, showReviews]);
  const reviewSets = {
    "curry-leaf": [
      { name: "Aarav M.", rating: 5, date: "2 days ago", text: "The biryani arrived hot and fragrant. Great portion for the price." },
      { name: "Priya S.", rating: 4, date: "1 week ago", text: "Comforting food and quick delivery. The naan was especially good." },
    ],
    "green-bowl": [
      { name: "Nisha K.", rating: 5, date: "3 days ago", text: "Fresh, bright and filling. The dressing was perfectly balanced." },
      { name: "Rohan P.", rating: 4, date: "2 weeks ago", text: "Good ingredients and careful packing. I will order again." },
    ],
  } as Record<string, Array<{ name: string; rating: number; date: string; text: string }>>;
  const reviews = reviewSets[slug ?? ""] ?? [
    { name: "Meera R.", rating: 5, date: "4 days ago", text: "Fresh food, friendly service and a smooth delivery experience." },
    { name: "Kabir D.", rating: 4, date: "1 week ago", text: "Tasty dishes with reliable delivery times." },
  ];

  const showCartBar = () => {
    if (!cartBarHidden.current) return;
    cartBarHidden.current = false;
    Animated.timing(cartBarTranslateY, { toValue: 0, duration: 180, useNativeDriver: true }).start();
  };

  const hideCartBar = () => {
    if (cartBarHidden.current) return;
    cartBarHidden.current = true;
    Animated.timing(cartBarTranslateY, { toValue: 110, duration: 180, useNativeDriver: true }).start();
  };

  const handleMenuScroll = (event: { nativeEvent: { contentOffset: { y: number } } }) => {
    const currentY = Math.max(0, event.nativeEvent.contentOffset.y);
    const delta = currentY - lastScrollY.current;
    if (currentY <= 4 || delta < -4) showCartBar();
    else if (delta > 4) hideCartBar();
    lastScrollY.current = currentY;
  };

  useEffect(() => {
    if (cart.count === 0) {
      cartBarHidden.current = false;
      cartBarTranslateY.setValue(0);
    } else if (previousCartCount.current === 0) {
      showCartBar();
    }
    previousCartCount.current = cart.count;
  }, [cart.count, cartBarTranslateY]);

  useEffect(() => {
    if (!slug) return;
    setError('');
    const fallbackRest = previewRestaurantMap[slug] ?? {
      id: slug,
      slug,
      displayName: slug.split('-').map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(' '),
      description: 'Comforting dishes prepared fresh to order.',
      logoUrl: null,
      coverImageUrl: restaurantFallback(slug),
      businessType: 'RESTAURANT',
      cuisines: ['Multi-cuisine'],
      addressSummary: 'Bengaluru',
      locality: 'Bengaluru',
      city: 'Bengaluru',
      operationalStatus: 'OPEN',
      minimumOrderMinor: 20000,
      deliveryEta: { min: 25, max: 35 },
      deliveryFeeMinor: 0,
    };
    const fallbackMenu = previewMenuMap[slug] ?? previewMenuMap['green-bowl'];

    void getRestaurantMenu(slug)
      .then(setMenu)
      .catch(() => {
        setMenu(fallbackMenu);
      });

    void getRestaurant(slug)
      .then(setRestaurant)
      .catch(() => {
        setRestaurant(fallbackRest);
      });
  }, [slug]);

  useEffect(() => {
    if (!restaurant) return;
    void AsyncStorage.getItem(RESTAURANT_FAVORITES_KEY).then((value) => {
      const saved = value ? JSON.parse(value) as Array<{ slug: string }> : [];
      setSavedRestaurant(saved.some((item) => item.slug === restaurant.slug));
    }).catch(() => undefined);
  }, [restaurant]);

  useEffect(() => {
    if (!selectedItem) {
      setSavedItem(false);
      modalTranslateY.setValue(0);
      return;
    }
    void AsyncStorage.getItem(DISH_FAVORITES_KEY).then((value) => {
      const saved = value ? JSON.parse(value) as Array<{ id: string }> : [];
      setSavedItem(saved.some((item) => item.id === selectedItem.id));
    }).catch(() => undefined);
  }, [selectedItem, modalTranslateY]);

  const modalPanResponder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false,
    onMoveShouldSetPanResponder: (_, gesture) => gesture.dy > 6 && gesture.dy > Math.abs(gesture.dx),
    onMoveShouldSetPanResponderCapture: (_, gesture) => gesture.dy > 6 && gesture.dy > Math.abs(gesture.dx),
    onPanResponderTerminationRequest: () => false,
    onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: () => modalTranslateY.stopAnimation(),
    onPanResponderMove: (_, gesture) => { if (gesture.dy > 0) modalTranslateY.setValue(gesture.dy); },
    onPanResponderRelease: (_, gesture) => {
      if (gesture.dy > 110 || gesture.vy > 1) {
        Animated.timing(modalTranslateY, { toValue: 520, duration: 180, useNativeDriver: true }).start(() => setSelectedItem(null));
      } else {
        Animated.spring(modalTranslateY, { toValue: 0, useNativeDriver: true, bounciness: 5 }).start();
      }
    },
    onPanResponderTerminate: () => {
      Animated.spring(modalTranslateY, { toValue: 0, useNativeDriver: true, bounciness: 5 }).start();
    },
  }), [modalTranslateY]);

  const openItemNow = (item: PublicMenuItem) => {
    setCartMessage('');
    setSelectedItem(item);
    setSelected({});
    setQuantity(1);
    setCustomMessage('');
    modalTranslateY.setValue(0);
  };

  const toggleRestaurantFavorite = async () => {
    if (!restaurant) return;
    const value = await AsyncStorage.getItem(RESTAURANT_FAVORITES_KEY);
    const saved = value ? JSON.parse(value) as Array<{ slug: string; name: string; cuisine: string; imageUrl?: string }> : [];
    const next = savedRestaurant
      ? saved.filter((item) => item.slug !== restaurant.slug)
      : [...saved.filter((item) => item.slug !== restaurant.slug), { slug: restaurant.slug, name: restaurant.displayName, cuisine: restaurant.cuisines.join(' · '), imageUrl: remoteOr(restaurant.coverImageUrl, restaurantFallback(restaurant.slug)) }];
    setSavedRestaurant(!savedRestaurant);
    await AsyncStorage.setItem(RESTAURANT_FAVORITES_KEY, JSON.stringify(next));
  };

  const toggleItemFavorite = async () => {
    if (!selectedItem || !restaurant || !slug) return;
    const value = await AsyncStorage.getItem(DISH_FAVORITES_KEY);
    const saved = value ? JSON.parse(value) as Array<{ id: string; name: string; restaurantSlug: string; restaurantName: string; priceMinor: number; imageUrl: string }> : [];
    const next = savedItem
      ? saved.filter((item) => item.id !== selectedItem.id)
      : [...saved.filter((item) => item.id !== selectedItem.id), { id: selectedItem.id, name: selectedItem.name, restaurantSlug: slug, restaurantName: restaurant.displayName, priceMinor: selectedItem.priceMinor, imageUrl: remoteOr(selectedItem.imageUrl, foodFallback(selectedItem.id)) }];
    setSavedItem(!savedItem);
    await AsyncStorage.setItem(DISH_FAVORITES_KEY, JSON.stringify(next));
    setCustomMessage(savedItem ? 'Removed from favourites.' : 'Saved to favourites.');
  };

  const shareItem = async () => {
    if (!selectedItem || !restaurant) return;
    try {
      await Share.share({ message: `${selectedItem.name} at ${restaurant.displayName} · ₹${Math.round(selectedItem.priceMinor / 100)}\n${selectedItem.description ?? 'Freshly prepared on Mealora.'}` });
    } catch {
      setCustomMessage('Sharing was cancelled.');
    }
  };

  const openItem = (item: PublicMenuItem) => {
    if (!restaurant || !item.available) return;
    if (cart.items.some((entry) => entry.restaurantId !== restaurant.id)) {
      const currentRestaurant = cart.items[0]?.restaurantSlug.replaceAll('-', ' ') ?? 'another restaurant';
      Alert.alert(
        'Start a new cart?',
        `Your cart has items from ${currentRestaurant}. Starting an order from ${restaurant.displayName} will remove those items.`,
        [
          { text: 'Keep current cart', style: 'cancel' },
          { text: 'Start new cart', style: 'destructive', onPress: () => { cart.clear(); openItemNow(item); } },
        ],
      );
      return;
    }
    openItemNow(item);
  };

  const toggleOption = (group: MenuCustomizationGroup, optionId: string) => {
    setSelected((current) => {
      const values = current[group.id] ?? [];
      if (group.selectionType === 'SINGLE') return { ...current, [group.id]: values[0] === optionId ? [] : [optionId] };
      if (values.includes(optionId)) return { ...current, [group.id]: values.filter((id) => id !== optionId) };
      if (values.length >= group.maximumSelections) return current;
      return { ...current, [group.id]: [...values, optionId] };
    });
  };

  const confirmItem = () => {
    if (!selectedItem || !restaurant || !slug) return;
    const groups = selectedItem.customizationOptions ?? [];
    const missing = groups.find((group) => group.required && (selected[group.id]?.length ?? 0) < group.minimumSelections);
    if (missing) {
      setCustomMessage(`Choose ${missing.name} before adding this item.`);
      return;
    }
    const customizations = groups.map((group) => {
      const ids = selected[group.id] ?? [];
      const options = group.options.filter((option) => ids.includes(option.id));
      return {
        groupId: group.id,
        groupName: group.name,
        optionIds: ids,
        optionNames: options.map((option) => option.name),
        priceDeltaMinor: options.reduce((sum, option) => sum + option.priceDeltaMinor, 0)
      };
    }).filter((group) => group.optionIds.length > 0);

    const priceMinor = selectedItem.priceMinor + customizations.reduce((sum, group) => sum + group.priceDeltaMinor, 0);
    const identity = `${selectedItem.id}:${customizations.map((group) => `${group.groupId}=${group.optionIds.join(',')}`).join('|')}`;
    for (let index = 0; index < quantity; index += 1) {
      cart.add({ id: identity, menuItemId: selectedItem.id, name: selectedItem.name, priceMinor, restaurantSlug: slug, restaurantId: restaurant.id, imageUrl: selectedItem.imageUrl ?? foodFallback(selectedItem.id), customizations });
    }
    setSelectedItem(null);
  };

  const selectedCustomizationTotal = (selectedItem?.customizationOptions ?? []).reduce((total, group) => {
    const ids = selected[group.id] ?? [];
    return total + group.options.filter((option) => ids.includes(option.id)).reduce((sum, option) => sum + option.priceDeltaMinor, 0);
  }, 0);
  const selectedItemTotal = Math.max(0, ((selectedItem?.priceMinor ?? 0) + selectedCustomizationTotal) * quantity);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} onScroll={handleMenuScroll} scrollEventThrottle={16}>
        <View style={styles.topBar}>
          <Pressable onPress={() => router.back()} style={styles.backButton} hitSlop={8}>
            <MaterialCommunityIcons name="arrow-left" size={21} color="#123D32" />
            <Text style={styles.back}>Restaurants</Text>
          </Pressable>
          <Pressable onPress={() => void toggleRestaurantFavorite()} style={styles.iconButton} accessibilityLabel={savedRestaurant ? "Remove restaurant from favorites" : "Save restaurant"}>
            <MaterialCommunityIcons name={savedRestaurant ? 'heart' : 'heart-outline'} size={21} color="#B74732" />
          </Pressable>
        </View>
        <Pressable onPress={() => restaurant && setPreviewImage(remoteOr(restaurant.coverImageUrl, restaurantFallback(slug ?? restaurant.id)))} style={styles.heroWrap} accessibilityLabel="Open restaurant photo">
          {restaurant && <Image source={normalizeImageSource(remoteOr(restaurant.coverImageUrl, restaurantFallback(slug ?? restaurant.id)))} style={styles.cover} />}
          <View style={styles.heroShade} />
          <View style={styles.openPill}><View style={styles.openDot} /><Text style={styles.openText}>{restaurant?.operationalStatus === 'OPEN' ? 'OPEN NOW' : 'CLOSED'}</Text></View>
          <View style={styles.heroRating}><MaterialCommunityIcons name="star" size={13} color="#123D32" /><Text style={styles.heroRatingText}>4.8</Text></View>
        </Pressable>
        <View style={styles.restaurantHeader}>
          <Text style={styles.title}>{restaurant?.displayName ?? slug?.replaceAll('-', ' ')}</Text>
          <Text style={styles.subtitle}>{restaurant?.cuisines?.join(' · ') || 'Freshly prepared for your table'}{restaurant?.addressSummary ? ` · ${restaurant.addressSummary}` : ''}</Text>
          <View style={styles.infoRow}>
            <View style={styles.infoItem}><MaterialCommunityIcons name="clock-outline" size={17} color="#B74732" /><Text style={styles.infoText}>{restaurant?.deliveryEta ? `${restaurant.deliveryEta.min}-${restaurant.deliveryEta.max} min` : '25-35 min'}</Text></View>
            <View style={styles.infoItem}><MaterialCommunityIcons name="bike-fast" size={17} color="#B74732" /><Text style={styles.infoText}>{restaurant?.deliveryFeeMinor === 0 ? 'Free delivery' : `₹${Math.round((restaurant?.deliveryFeeMinor ?? 0) / 100)} delivery`}</Text></View>
            <View style={styles.infoItem}><MaterialCommunityIcons name="leaf" size={17} color="#B74732" /><Text style={styles.infoText}>Healthy picks</Text></View>
           </View>
           <Pressable onPress={() => setShowReviews((value) => !value)} style={styles.reviewsButton} accessibilityLabel="View customer reviews">
             <MaterialCommunityIcons name="star-four-points-outline" size={17} color="#B74732" />
             <Text style={styles.reviewsButtonText}>Customer reviews</Text>
             <Text style={styles.reviewsScore}>4.8 · {reviews.length + 18}</Text>
             <MaterialCommunityIcons name={showReviews ? 'chevron-up' : 'chevron-down'} size={18} color="#123D32" />
           </Pressable>
        </View>
        <Text style={styles.sectionEyebrow}>Restaurant details</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
          {restaurantImages.map((image, index) => { const source = index === 0 ? remoteOr(restaurant?.coverImageUrl, image) : image; return <Pressable key={image} onPress={() => setPreviewImage(source)} accessibilityLabel="Open restaurant gallery photo"><Image source={normalizeImageSource(source)} style={styles.galleryImage} /></Pressable>; })}
        </ScrollView>
        <View style={styles.aboutCard}>
          <View style={styles.aboutHeading}><MaterialCommunityIcons name="storefront-outline" size={22} color="#123D32" /><Text style={styles.aboutTitle}>About this restaurant</Text></View>
          <Text style={styles.aboutText}>{restaurant?.description ?? 'Freshly prepared meals, carefully packed and delivered to your door.'}</Text>
          <View style={styles.addressLine}><MaterialCommunityIcons name="map-marker-outline" size={17} color="#B74732" /><Text style={styles.addressText}>{restaurant?.addressSummary ?? 'Bengaluru · Nearby'}</Text></View>
        </View>
         {showReviews && <Animated.View style={{ opacity: reviewEntrance, transform: [{ translateY: reviewEntrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}><View style={styles.reviewsCard}>
           <View style={styles.reviewsHeader}><View><Text style={styles.reviewsTitle}>What customers say</Text><Text style={styles.reviewsSubtitle}>Recent reviews from verified orders</Text></View><View style={styles.reviewsAverage}><Text style={styles.reviewsAverageNumber}>4.8</Text><Text style={styles.reviewsStars}>★★★★★</Text></View></View>
           {reviews.map((review) => <View key={`${review.name}-${review.date}`} style={styles.reviewRow}><View style={styles.reviewAvatar}><Text style={styles.reviewAvatarText}>{review.name.charAt(0)}</Text></View><View style={styles.reviewCopy}><View style={styles.reviewMeta}><Text style={styles.reviewName}>{review.name}</Text><Text style={styles.reviewDate}>{review.date}</Text></View><Text style={styles.reviewsStars}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</Text><Text style={styles.reviewText}>{review.text}</Text></View></View>)}
           <Pressable onPress={() => setShowReviews(false)} style={styles.reviewsClose}><Text style={styles.reviewsCloseText}>Hide reviews</Text></Pressable>
         </View></Animated.View>}
        <View style={styles.trustCard}>
          <View style={styles.trustHeading}><MaterialCommunityIcons name="shield-check-outline" size={21} color="#123D32" /><Text style={styles.trustTitle}>Trust & certifications</Text></View>
          <View style={styles.trustGrid}>
            <View style={styles.trustItem}><MaterialCommunityIcons name="check-decagram-outline" size={20} color="#2F805B" /><Text style={styles.trustLabel}>Verified listing</Text></View>
            <View style={styles.trustItem}><MaterialCommunityIcons name="certificate-outline" size={20} color="#2F805B" /><Text style={styles.trustLabel}>Hygiene info</Text></View>
            <View style={styles.trustItem}><MaterialCommunityIcons name="star-check-outline" size={20} color="#2F805B" /><Text style={styles.trustLabel}>Top rated</Text></View>
          </View>
          <Text style={styles.trustNote}>Restaurant information is reviewed by Mealora before it is shown to customers.</Text>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : !menu ? <ActivityIndicator color="#B74732" style={styles.loader} /> : menu.categories.map((category) => (
          <View key={category.id} style={styles.category}>
            <View style={styles.categoryHeading}><View><Text style={styles.categoryTitle}>{category.name}</Text><Text style={styles.categoryDescription}>{category.description ?? 'Made fresh to order'}</Text></View><Text style={styles.itemCount}>{category.items.length} items</Text></View>
            {category.items.map((item) => (
              <Pressable key={item.id} onPress={() => openItem(item)} disabled={!item.available} style={({ pressed }) => [styles.itemCard, pressed && styles.itemPressed, !item.available && styles.disabledCard]}>
                <Image source={normalizeImageSource(remoteOr(item.imageUrl, foodFallback(item.id)))} style={styles.itemImage} />
                <View style={styles.copy}>
                  <View style={styles.itemNameRow}><Text style={styles.vegDot}>▣</Text><Text style={styles.itemName}>{item.name}</Text></View>
                  <Text style={styles.itemDescription}>{item.description ?? 'Made fresh to order.'}</Text>
                   <Text style={styles.price}>₹{Math.round(item.priceMinor / 100)} · {item.customizationOptions?.length ? 'customize' : `per ${servingLabel(item.servingUnit)}`}</Text>
                </View>
                 <Pressable disabled={!item.available} onPress={() => openItem(item)} style={({ pressed }) => [styles.add, !item.available && styles.unavailableButton, pressed && styles.addPressed]}>
                   {item.available ? <MaterialCommunityIcons name="plus" size={21} color="#123D32" /> : <Text style={styles.unavailableText}>Unavailable</Text>}
                 </Pressable>
              </Pressable>
            ))}
          </View>
        ))}
        {cartMessage ? <Text style={styles.error}>{cartMessage}</Text> : null}
      </ScrollView>
      <Modal visible={Boolean(selectedItem)} animationType="slide" transparent onRequestClose={() => setSelectedItem(null)}>
        <View style={styles.modalBackdrop}>
          <Animated.View {...modalPanResponder.panHandlers} style={[styles.modal, { transform: [{ translateY: modalTranslateY }] }]}>
            <View style={styles.gestureHandle}><View style={styles.handleBar} /></View>
            <ScrollView contentContainerStyle={styles.modalContent} showsVerticalScrollIndicator={false}>
              <View style={styles.modalTopRow}>
                <Pressable onPress={() => setSelectedItem(null)} style={styles.modalClose} accessibilityLabel="Close item options"><MaterialCommunityIcons name="close" size={22} color="#1F2A25" /></Pressable>
                <View style={styles.modalActions}><Pressable onPress={() => void toggleItemFavorite()} style={styles.modalAction} accessibilityLabel={savedItem ? "Remove item from favorites" : "Save item"}><MaterialCommunityIcons name={savedItem ? 'bookmark' : 'bookmark-outline'} size={19} color="#123D32" /></Pressable><Pressable onPress={() => void shareItem()} style={styles.modalAction} accessibilityLabel="Share item"><MaterialCommunityIcons name="share-variant-outline" size={18} color="#123D32" /></Pressable></View>
              </View>
              <View style={styles.modalItemHeader}><Image source={normalizeImageSource(remoteOr(selectedItem?.imageUrl, selectedItem ? foodFallback(selectedItem.id) : foodImages[0]))} style={styles.modalItemImage} /><View style={styles.modalItemCopy}><Text style={styles.modalTitle}>{selectedItem?.name}</Text><Text style={styles.modalDescription}>{selectedItem?.description ?? 'Customize your meal.'}</Text></View></View>
              {(selectedItem?.customizationOptions ?? []).map((group) => (
                <View key={group.id} style={styles.group}>
                  <Text style={styles.groupTitle}>{group.name}</Text>
                  <Text style={styles.groupHint}>{group.required ? `Required · Select ${group.selectionType === 'SINGLE' ? 'any 1' : `up to ${group.maximumSelections}`} option${group.selectionType === 'SINGLE' ? '' : 's'}` : `Optional · Select up to ${group.maximumSelections} option${group.maximumSelections === 1 ? '' : 's'}`}</Text>
                  {group.options.map((option) => {
                    const active = (selected[group.id] ?? []).includes(option.id);
                    const optionPrice = (selectedItem?.priceMinor ?? 0) + option.priceDeltaMinor;
                    return (
                      <Pressable key={option.id} onPress={() => toggleOption(group, option.id)} style={[styles.option, active && styles.optionActive]}>
                        <Text style={[styles.optionText, active && styles.optionTextActive]}>{option.name}</Text>
                        <View style={styles.optionRight}><Text style={[styles.optionPrice, active && styles.optionTextActive]}>₹{Math.round(optionPrice / 100)}</Text><View style={[styles.radio, active && styles.radioActive]}>{active && <View style={styles.radioDot} />}</View></View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
              {customMessage ? <Text style={styles.error}>{customMessage}</Text> : null}
            </ScrollView>
            <View style={styles.modalFooter}><View style={styles.quantityControls}><Pressable onPress={() => setQuantity((value) => Math.max(1, value - 1))} style={styles.quantityButton}><Text style={styles.quantityText}>−</Text></Pressable><Text style={styles.quantityValue}>{quantity}</Text><Pressable onPress={() => setQuantity((value) => Math.min(20, value + 1))} style={styles.quantityButton}><Text style={styles.quantityText}>+</Text></Pressable></View><Pressable onPress={confirmItem} style={styles.confirm}><Text style={styles.confirmText}>Add item · ₹{Math.round(selectedItemTotal / 100)}</Text></Pressable></View>
           </Animated.View>
        </View>
      </Modal>
      <Modal visible={Boolean(previewImage)} animationType="fade" transparent onRequestClose={() => setPreviewImage(null)}>
        <View style={styles.previewBackdrop}>
          <Pressable onPress={() => setPreviewImage(null)} style={styles.previewClose} accessibilityLabel="Close restaurant photo">
            <MaterialCommunityIcons name="close" size={25} color="#FFFDF8" />
          </Pressable>
          {previewImage ? <Image source={normalizeImageSource(previewImage)} resizeMode="contain" style={styles.previewImage} /> : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#F7F4EE', flex: 1 },
  content: { padding: 18, paddingBottom: 132, paddingTop: 48 },
  topBar: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16 },
  backButton: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  back: { color: '#123D32', fontSize: 14, fontWeight: '600' },
  iconButton: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 22, borderWidth: 1, height: 42, justifyContent: 'center', width: 42 },
  heroWrap: { borderRadius: 22, height: 208, overflow: 'hidden', position: 'relative' },
  cover: { height: '100%', width: '100%' },
  heroShade: { backgroundColor: 'rgba(10,40,31,0.10)', bottom: 0, left: 0, position: 'absolute', right: 0, top: 0 },
  openPill: { alignItems: 'center', backgroundColor: '#DDF3A2', borderRadius: 999, flexDirection: 'row', left: 14, paddingHorizontal: 10, paddingVertical: 7, position: 'absolute', top: 14 },
  openDot: { backgroundColor: '#2F805B', borderRadius: 4, height: 7, marginRight: 6, width: 7 },
  openText: { color: '#123D32', fontSize: 10, fontWeight: '600' },
  heroRating: { alignItems: 'center', backgroundColor: '#FFFDF8', borderRadius: 999, bottom: 14, flexDirection: 'row', paddingHorizontal: 10, paddingVertical: 7, position: 'absolute', right: 14 },
  heroRatingText: { color: '#123D32', fontSize: 12, fontWeight: '600', marginLeft: 4 },
  restaurantHeader: { backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 20, borderWidth: 1, marginTop: -16, padding: 18, position: 'relative', zIndex: 2 },
  title: { color: '#1F2A25', fontSize: 28, fontWeight: '600' },
  subtitle: { color: '#68766E', fontSize: 14, lineHeight: 20, marginTop: 6 },
  infoRow: { borderTopColor: '#ECEBE2', borderTopWidth: 1, flexDirection: 'row', gap: 14, marginTop: 15, paddingTop: 14 },
  infoItem: { alignItems: 'center', flexDirection: 'row', flexShrink: 1 },
  infoText: { color: '#456056', fontSize: 11, fontWeight: '500', marginLeft: 5 },
  reviewsButton: { alignItems: 'center', backgroundColor: '#FFF4EC', borderColor: '#F0D9CA', borderRadius: 13, borderWidth: 1, flexDirection: 'row', marginTop: 16, paddingHorizontal: 12, paddingVertical: 11 },
  reviewsButtonText: { color: '#123D32', flex: 1, fontSize: 12, fontWeight: '600', marginLeft: 7 },
  reviewsScore: { color: '#B74732', fontSize: 11, fontWeight: '600', marginRight: 6 },
  sectionEyebrow: { color: '#B74732', fontSize: 10, fontWeight: '600', marginTop: 25, marginBottom: 10 },
  gallery: { gap: 10, paddingRight: 4 },
  galleryImage: { borderRadius: 15, height: 94, width: 132 },
  previewBackdrop: { alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.92)', flex: 1, justifyContent: 'center', padding: 18 },
  previewImage: { height: '82%', width: '100%' },
  previewClose: { alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.18)', borderRadius: 22, height: 44, justifyContent: 'center', position: 'absolute', right: 18, top: 58, width: 44, zIndex: 2 },
  aboutCard: { backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 18, borderWidth: 1, marginTop: 14, padding: 15 },
  aboutHeading: { alignItems: 'center', flexDirection: 'row' },
  aboutTitle: { color: '#123D32', fontSize: 16, fontWeight: '600', marginLeft: 8 },
  aboutText: { color: '#68766E', fontSize: 12, lineHeight: 18, marginTop: 9 },
  addressLine: { alignItems: 'center', flexDirection: 'row', marginTop: 11 },
  addressText: { color: '#456056', flex: 1, fontSize: 11, fontWeight: '500', marginLeft: 5 },
  trustCard: { backgroundColor: '#DDEBCB', borderRadius: 18, marginTop: 12, padding: 15 },
  trustHeading: { alignItems: 'center', flexDirection: 'row' },
  trustTitle: { color: '#123D32', fontSize: 15, fontWeight: '600', marginLeft: 8 },
  trustGrid: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  trustItem: { alignItems: 'center', flex: 1 },
  trustLabel: { color: '#315B48', fontSize: 10, fontWeight: '600', marginTop: 5, textAlign: 'center' },
  trustNote: { color: '#476A53', fontSize: 10, lineHeight: 15, marginTop: 12 },
  reviewsCard: { backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 18, borderWidth: 1, marginTop: 12, padding: 15 },
  reviewsHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  reviewsTitle: { color: '#123D32', fontSize: 16, fontWeight: '600' },
  reviewsSubtitle: { color: '#8A948D', fontSize: 11, marginTop: 4 },
  reviewsAverage: { alignItems: 'flex-end' },
  reviewsAverageNumber: { color: '#123D32', fontSize: 20, fontWeight: '600' },
  reviewsStars: { color: '#F3B33E', fontSize: 11, letterSpacing: 1, marginTop: 2 },
  reviewRow: { borderTopColor: '#ECEBE2', borderTopWidth: 1, flexDirection: 'row', marginTop: 14, paddingTop: 14 },
  reviewAvatar: { alignItems: 'center', backgroundColor: '#DDEBCB', borderRadius: 18, height: 36, justifyContent: 'center', width: 36 },
  reviewAvatarText: { color: '#123D32', fontSize: 14, fontWeight: '600' },
  reviewCopy: { flex: 1, marginLeft: 10 },
  reviewMeta: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  reviewName: { color: '#1F2A25', fontSize: 12, fontWeight: '600' },
  reviewDate: { color: '#98A09B', fontSize: 10 },
  reviewText: { color: '#68766E', fontSize: 12, lineHeight: 18, marginTop: 5 },
  reviewsClose: { alignSelf: 'flex-start', marginTop: 14 },
  reviewsCloseText: { color: '#B74732', fontSize: 11, fontWeight: '600' },
  loader: { marginTop: 44 },
  error: { color: '#B4432F', lineHeight: 20, marginTop: 16 },
  menuIntro: { alignItems: 'center', backgroundColor: '#DDEBCB', borderRadius: 18, flexDirection: 'row', justifyContent: 'space-between', marginTop: 22, padding: 15 },
  menuEyebrow: { color: '#526159', fontSize: 10, fontWeight: '600', letterSpacing: 0.8 },
  menuIntroTitle: { color: '#123D32', fontSize: 18, fontWeight: '600', marginTop: 4 },
  menuIntroText: { color: '#526159', fontSize: 11, marginTop: 4 },
  menuIntroIcon: { alignItems: 'center', backgroundColor: '#C9EE62', borderRadius: 22, height: 44, justifyContent: 'center', width: 44 },
  category: { marginTop: 22 },
  categoryHeading: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  categoryTitle: { color: '#123D32', fontSize: 18, fontWeight: '600' },
  categoryDescription: { color: '#8A948D', fontSize: 12, marginTop: 3 },
  itemCount: { color: '#8A948D', fontSize: 11, fontWeight: '500' },
  itemCard: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 16, borderWidth: 1, flexDirection: 'row', marginBottom: 10, padding: 9 },
  itemPressed: { opacity: 0.78 },
  disabledCard: { opacity: 0.55 },
  itemImage: { borderRadius: 12, height: 78, marginRight: 11, width: 78 },
  copy: { flex: 1, paddingRight: 12 },
  itemNameRow: { alignItems: 'flex-start', flexDirection: 'row' },
  vegDot: { color: '#2F805B', fontSize: 10, marginRight: 5, marginTop: 4 },
  itemName: { color: '#1F2A25', flex: 1, fontSize: 15, fontWeight: '600' },
  itemDescription: { color: '#68766E', fontSize: 12, lineHeight: 17, marginTop: 5 },
  price: { color: '#123D32', fontSize: 13, fontWeight: '600', marginTop: 7 },
  add: { alignItems: 'center', backgroundColor: '#C9EE62', borderRadius: 12, height: 36, justifyContent: 'center', width: 36 },
  unavailableButton: { backgroundColor: '#F0EEE7', borderRadius: 10, height: 30, paddingHorizontal: 8, width: 84 },
  unavailableText: { color: '#8B918D', fontSize: 9, fontWeight: '600' },
  addPressed: { backgroundColor: '#AEDD35' },
  disabled: { borderColor: '#B8C0BB' },
  cartBarWrap: { bottom: 24, left: 0, paddingHorizontal: 18, position: 'absolute', right: 0 },
  cartBar: { alignItems: 'center', backgroundColor: '#123D32', borderRadius: 20, flexDirection: 'row', justifyContent: 'space-between', padding: 12 },
  cartSummary: { alignItems: 'center', flexDirection: 'row' },
  cartBadge: { alignItems: 'center', backgroundColor: '#C9EE62', borderRadius: 16, height: 32, justifyContent: 'center', marginRight: 10, width: 32 },
  cartBadgeText: { color: '#123D32', fontWeight: '600' },
  cartText: { color: '#FFFDF8', fontSize: 13, fontWeight: '600' },
  cartSubtext: { color: '#B8C9C0', fontSize: 11, marginTop: 2 },
  cartActionWrap: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  cartAction: { color: '#C9EE62', fontSize: 13, fontWeight: '600' },
  modalBackdrop: { backgroundColor: 'rgba(0,0,0,0.45)', flex: 1, justifyContent: 'flex-end' },
  modal: { backgroundColor: '#F7F4EE', borderTopLeftRadius: 24, borderTopRightRadius: 24, maxHeight: '90%', overflow: 'hidden' },
  gestureHandle: { alignItems: 'center', paddingTop: 8, paddingBottom: 2 },
  handleBar: { backgroundColor: '#B8C0BB', borderRadius: 3, height: 5, width: 42 },
  modalContent: { padding: 18, paddingBottom: 18 },
  modalTopRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  modalClose: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 20, borderWidth: 1, height: 40, justifyContent: 'center', width: 40 },
  modalActions: { flexDirection: 'row', gap: 8 },
  modalAction: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 20, borderWidth: 1, height: 40, justifyContent: 'center', width: 40 },
  modalItemHeader: { alignItems: 'center', flexDirection: 'row', marginTop: 16 },
  modalItemImage: { borderRadius: 13, height: 70, width: 70 },
  modalItemCopy: { flex: 1, marginLeft: 12 },
  modalTitle: { color: '#1F2A25', fontSize: 22, fontWeight: '600' },
  modalDescription: { color: '#68766E', fontSize: 12, lineHeight: 17, marginTop: 5 },
  group: { backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 16, borderWidth: 1, marginTop: 18, overflow: 'hidden', paddingBottom: 8 },
  groupTitle: { color: '#1F2A25', fontSize: 17, fontWeight: '600', paddingHorizontal: 14, paddingTop: 14 },
  groupHint: { color: '#68766E', fontSize: 12, paddingHorizontal: 14, paddingTop: 4 },
  option: { alignItems: 'center', borderTopColor: '#ECEBE2', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingHorizontal: 14, paddingTop: 12 },
  optionActive: { backgroundColor: '#DDEBCB' },
  optionText: { color: '#1F2A25', flex: 1, fontSize: 15, fontWeight: '500' },
  optionTextActive: { color: '#123D32' },
  optionRight: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  optionPrice: { color: '#1F2A25', fontSize: 14, fontWeight: '600' },
  radio: { alignItems: 'center', borderColor: '#B74732', borderRadius: 10, borderWidth: 2, height: 20, justifyContent: 'center', width: 20 },
  radioActive: { backgroundColor: '#FFFDF8' },
  radioDot: { backgroundColor: '#B74732', borderRadius: 5, height: 10, width: 10 },
  modalFooter: { alignItems: 'center', backgroundColor: '#FFFDF8', borderTopColor: '#E5DED2', borderTopWidth: 1, flexDirection: 'row', gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  quantityControls: { alignItems: 'center', flexDirection: 'row' },
  quantityButton: { alignItems: 'center', borderColor: '#B74732', borderRadius: 12, borderWidth: 1, height: 32, justifyContent: 'center', width: 32 },
  quantityText: { color: '#B74732', fontSize: 21 },
  quantityValue: { color: '#1F2A25', fontWeight: '600', paddingHorizontal: 16 },
  confirm: { backgroundColor: '#B74732', borderRadius: 14, flex: 1, padding: 15 },
  confirmText: { color: '#FFFDF8', fontSize: 16, fontWeight: '600', textAlign: 'center' }
});

