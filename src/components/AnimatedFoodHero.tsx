import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { normalizeImageSource } from "../utils/image-source";

type HeroSlide = {
  eyebrow: string;
  title: string;
  description: string;
  cta: string;
  action: "food" | "offers";
  image: string | number;
  accent: string;
};

type AnimatedFoodHeroProps = {
  onExploreFood: () => void;
  onExploreOffers: () => void;
};

const slides: HeroSlide[] = [
  {
    eyebrow: "LIMITED TIME · MEALORA SPECIAL",
    title: "Made fresh.\nMade for you.",
    description: "Real ingredients, deliciously made for your next craving.",
    cta: "Order now",
    action: "food",
    image: require("../../assets/mealora-food-landscape.png"),
    accent: "#C9EE62",
  },
  {
    eyebrow: "FRESH PICKS",
    title: "Your next\ncraving awaits.",
    description: "Handpicked restaurants, ready when you are.",
    cta: "Explore offers",
    action: "offers",
    image: "https://images.unsplash.com/photo-1579751626657-72bc17010498?auto=format&fit=crop&w=900&q=86",
    accent: "#C9EE62",
  },
  {
    eyebrow: "SWEET MOMENTS",
    title: "Little treats.\nBig happiness.",
    description: "Make room for something delicious today.",
    cta: "Find a treat",
    action: "food",
    image: "https://images.unsplash.com/photo-1551024506-0bbbbd3d8a0?auto=format&fit=crop&w=900&q=86",
    accent: "#C9EE62",
  },
];

export function AnimatedFoodHero({
  onExploreFood,
  onExploreOffers,
}: AnimatedFoodHeroProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const entrance = useRef(new Animated.Value(0)).current;
  const float = useRef(new Animated.Value(0)).current;
  const secondaryFloat = useRef(new Animated.Value(0)).current;
  const backgroundFloat = useRef(new Animated.Value(0)).current;
  const slideTransition = useRef(new Animated.Value(1)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  const slide = slides[activeIndex];
  const secondaryImage = useMemo(
    () => slides[(activeIndex + 1) % slides.length].image,
    [activeIndex],
  );

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) setReducedMotion(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      setReducedMotion,
    );
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    entrance.stopAnimation();
    float.stopAnimation();
    secondaryFloat.stopAnimation();
    backgroundFloat.stopAnimation();
    slideTransition.stopAnimation();

    if (reducedMotion) {
      entrance.setValue(1);
      float.setValue(0);
      secondaryFloat.setValue(0);
      backgroundFloat.setValue(0);
      slideTransition.setValue(1);
      return;
    }

    entrance.setValue(0);
    Animated.spring(entrance, {
      toValue: 1,
      damping: 18,
      mass: 0.9,
      stiffness: 125,
      useNativeDriver: true,
    }).start();

    const floating = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2600, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2600, useNativeDriver: true }),
      ]),
    );
    const secondary = Animated.loop(
      Animated.sequence([
        Animated.timing(secondaryFloat, { toValue: 1, duration: 3400, useNativeDriver: true }),
        Animated.timing(secondaryFloat, { toValue: 0, duration: 3400, useNativeDriver: true }),
      ]),
    );
    const background = Animated.loop(
      Animated.sequence([
        Animated.timing(backgroundFloat, { toValue: 1, duration: 5200, useNativeDriver: true }),
        Animated.timing(backgroundFloat, { toValue: 0, duration: 5200, useNativeDriver: true }),
      ]),
    );
    floating.start();
    secondary.start();
    background.start();

    return () => {
      floating.stop();
      secondary.stop();
      background.stop();
      entrance.stopAnimation();
      slideTransition.stopAnimation();
    };
  }, [backgroundFloat, entrance, float, reducedMotion, secondaryFloat, slideTransition]);

  useEffect(() => {
    if (reducedMotion) return;
    const timer = setInterval(() => {
      setActiveIndex((current) => (current + 1) % slides.length);
    }, 3600000);
    return () => clearInterval(timer);
  }, [reducedMotion]);

  useEffect(() => {
    slideTransition.setValue(1);
  }, [activeIndex, reducedMotion, slideTransition]);

  const selectSlide = (index: number) => {
    if (index === activeIndex) return;
    setActiveIndex(index);
  };

  const pressCta = () => {
    if (!reducedMotion) {
      Animated.sequence([
        Animated.timing(buttonScale, { toValue: 0.96, duration: 70, useNativeDriver: true }),
        Animated.spring(buttonScale, { toValue: 1, damping: 12, useNativeDriver: true }),
      ]).start();
    }
    if (slide.action === "offers") onExploreOffers();
    else onExploreFood();
  };

  const mainTranslateY = Animated.add(
    entrance.interpolate({ inputRange: [0, 1], outputRange: [34, 0] }),
    float.interpolate({ inputRange: [0, 1], outputRange: [4, -4] }),
  );
  const mainRotate = entrance.interpolate({ inputRange: [0, 1], outputRange: ["-8deg", "-2deg"] });
  const mainScale = entrance.interpolate({ inputRange: [0, 1], outputRange: [0.78, 1] });
  const backgroundTranslate = backgroundFloat.interpolate({ inputRange: [0, 1], outputRange: [0, -10] });
  const secondaryTranslate = secondaryFloat.interpolate({ inputRange: [0, 1], outputRange: [5, -5] });

  return (
    <View style={styles.hero} accessibilityLabel="Mealora food promotions">
      <Animated.View style={[styles.blobLarge, { transform: [{ translateY: backgroundTranslate }] }]} />
      <Animated.View style={[styles.blobSmall, { transform: [{ translateY: backgroundTranslate }] }]} />
      <View style={styles.orbitOne} />
      <View style={styles.orbitTwo} />
      <View style={styles.promiseBadge}><MaterialCommunityIcons name="silverware-fork-knife" size={13} color="#123D32" /><Text style={styles.promiseText}>FRESH TODAY</Text></View>

      <Animated.View
        style={[
          styles.heroCopy,
          {
            opacity: slideTransition,
            transform: [{ translateY: slideTransition.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
          },
        ]}
      >
        <Text style={styles.eyebrow}>{slide.eyebrow}</Text>
        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.description}>{slide.description}</Text>
        <View style={styles.heroMeta}><View style={styles.metaDot} /><Text style={styles.metaText}>Freshly prepared · 20–30 min</Text></View>
        <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={slide.cta}
            onPress={pressCta}
            style={({ pressed }) => [styles.cta, { backgroundColor: slide.accent }, pressed && styles.ctaPressed]}
          >
            <Text style={styles.ctaText}>{slide.cta}</Text>
            <MaterialCommunityIcons name="arrow-right" size={15} color="#FFFDF8" />
          </Pressable>
        </Animated.View>
      </Animated.View>
      <View style={styles.imageTag}><MaterialCommunityIcons name="clock-fast" size={14} color="#FFFDF8" /><Text style={styles.imageTagText}>20–30 min</Text></View>

      <Animated.View
        pointerEvents="none"
        style={[styles.secondaryFood, { transform: [{ translateY: secondaryTranslate }, { rotate: "12deg" }] }]}
      >
        <Image source={normalizeImageSource(secondaryImage)} style={styles.secondaryFoodImage} accessible={false} />
      </Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.mainFood,
          {
            opacity: entrance,
            transform: [{ perspective: 700 }, { translateY: mainTranslateY }, { scale: mainScale }, { rotate: mainRotate }],
          },
        ]}
      >
        <Image source={normalizeImageSource(slide.image)} style={styles.mainFoodImage} accessible={false} />
      </Animated.View>

      <View style={styles.pagination} accessibilityLabel="Promotion selector">
        {slides.map((item, index) => (
          <Pressable
            key={item.eyebrow}
            accessibilityRole="button"
            accessibilityLabel={`Promotion ${index + 1}`}
            accessibilityState={{ selected: index === activeIndex }}
            onPress={() => selectSlide(index)}
            style={[styles.dot, index === activeIndex && styles.dotActive]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { backgroundColor: "#123D32", borderRadius: 24, height: 270, marginTop: 18, overflow: "hidden", position: "relative" },
  blobLarge: {
    backgroundColor: "#2D6550",
    borderRadius: 100,
    height: 220,
    opacity: 0.38,
    position: "absolute",
    right: -64,
    top: -72,
    width: 220,
  },
  blobSmall: {
    backgroundColor: "#C9EE62",
    borderRadius: 28,
    height: 54,
    opacity: 0.42,
    position: "absolute",
    right: 22,
    top: 18,
    transform: [{ rotate: "18deg" }],
    width: 48,
  },
  orbitOne: {
    borderColor: "rgba(18, 61, 50, 0.12)",
    borderRadius: 120,
    borderWidth: 1,
    height: 206,
    position: "absolute",
    right: -18,
    top: 18,
    transform: [{ rotate: "-18deg" }],
    width: 206,
  },
  orbitTwo: {
    borderColor: "rgba(18, 61, 50, 0.10)",
    borderRadius: 100,
    borderWidth: 1,
    height: 164,
    position: "absolute",
    right: 3,
    top: 38,
    transform: [{ rotate: "22deg" }],
    width: 164,
  },
  promiseBadge: { alignItems: "center", backgroundColor: "#C9EE62", borderRadius: 999, flexDirection: "row", left: 16, paddingHorizontal: 8, paddingVertical: 5, position: "absolute", top: 14, zIndex: 6 },
  promiseText: { color: "#123D32", fontSize: 8, fontWeight: "900", letterSpacing: 0.7, marginLeft: 5 },
  heroCopy: { bottom: 0, justifyContent: "flex-start", left: 0, paddingLeft: 20, paddingRight: 8, paddingTop: 58, position: "absolute", top: 0, width: "52%", zIndex: 3 },
  eyebrow: { color: "#C9EE62", fontSize: 8, fontWeight: "900", letterSpacing: 1.4 },
  title: { color: "#FFFDF8", fontSize: 25, fontWeight: "900", lineHeight: 28, marginTop: 10 },
  description: { color: "#C5D5CC", fontSize: 11, lineHeight: 16, marginTop: 10, maxWidth: 155 },
  heroMeta: { alignItems: "center", flexDirection: "row", marginTop: 13 },
  metaDot: { backgroundColor: "#C9EE62", borderRadius: 4, height: 6, marginRight: 5, width: 6 },
  metaText: { color: "#D9E8B8", fontSize: 9, fontWeight: "800" },
  cta: { alignItems: "center", backgroundColor: "#C9EE62", borderRadius: 18, flexDirection: "row", gap: 7, marginTop: 17, paddingHorizontal: 15, paddingVertical: 10, shadowColor: "#C9EE62", shadowOffset: { height: 3, width: 0 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 2, alignSelf: "flex-start" },
  ctaPressed: { opacity: 0.82 },
  ctaText: { color: "#FFFDF8", fontSize: 11, fontWeight: "900" },
  mainFood: { bottom: 27, height: 176, position: "absolute", right: 16, width: 154, zIndex: 2 },
  mainFoodImage: { borderColor: "rgba(255, 253, 248, 0.90)", borderRadius: 20, borderWidth: 3, height: "100%", shadowColor: "#071C16", shadowOffset: { height: 8, width: 0 }, shadowOpacity: 0.28, shadowRadius: 14, width: "100%" },
  imageTag: { alignItems: "center", backgroundColor: "#E85D3F", borderRadius: 999, bottom: 22, flexDirection: "row", paddingHorizontal: 10, paddingVertical: 7, position: "absolute", right: 22, zIndex: 5 },
  imageTagText: { color: "#FFFDF8", fontSize: 9, fontWeight: "900", marginLeft: 4 },
  secondaryFood: { display: "none" },
  secondaryFoodImage: { height: "100%", width: "100%" },
  pagination: { display: "none" },
  dot: { backgroundColor: "#9FB989", borderRadius: 4, height: 5, width: 5 },
  dotActive: { backgroundColor: "#E85D3F", width: 20 },
});
