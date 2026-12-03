import { StatusBar } from "expo-status-bar";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useCart } from "../state/cart";
import { useAuth } from "../state/auth";
import { colors, radii, shadows, spacing } from "../theme";
import { normalizeImageSource } from "../utils/image-source";

const cartImage = "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=600&q=82";
const COUPON_KEY = "mealora.checkout.coupon";

export default function CartScreen() {
  const cart = useCart();
  const auth = useAuth();
  const { coupon: offeredCode } = useLocalSearchParams<{ coupon?: string }>();
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState("");
  const [couponMessage, setCouponMessage] = useState("");

  useEffect(() => {
    void AsyncStorage.getItem(COUPON_KEY).then((value) => {
      if (!value) return;
      setAppliedCoupon(value);
      if (!offeredCode) setCouponInput(value);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (typeof offeredCode !== "string") return;
    setCouponInput(offeredCode.toUpperCase());
    setCouponMessage("Tap Apply to use this offer.");
  }, [offeredCode]);

  const applyCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!["FRESH40", "MEALORA0", "BOWL25"].includes(code)) {
      setCouponMessage("Enter a valid coupon code.");
      return;
    }
    setAppliedCoupon(code);
    setCouponInput(code);
    setCouponMessage(code === "MEALORA0" ? "Free delivery applied." : code === "BOWL25" ? "₹100 off applied." : "40% off applied.");
    await AsyncStorage.setItem(COUPON_KEY, code);
  };

  const removeCoupon = async () => {
    setAppliedCoupon("");
    setCouponInput("");
    setCouponMessage("Coupon removed.");
    await AsyncStorage.removeItem(COUPON_KEY);
  };

  const deliveryMinor = cart.items.length && appliedCoupon !== "MEALORA0" ? 3900 : 0;
  const discount = appliedCoupon === "FRESH40"
    ? Math.min(12000, Math.round(cart.totalMinor * 0.4))
    : appliedCoupon === "BOWL25" ? Math.min(10000, cart.totalMinor) : 0;
  const totalMinor = Math.max(0, cart.totalMinor + deliveryMinor - discount);
  const sameCodeIsApplied = Boolean(appliedCoupon && couponInput.trim().toUpperCase() === appliedCoupon);

  const couponCard = (
    <View style={styles.couponCard}>
      <View style={styles.couponHeading}>
        <Text style={styles.couponIcon}>%</Text>
        <Text style={styles.couponTitle}>Apply coupon</Text>
      </View>
      <View style={styles.couponRow}>
        <TextInput
          value={couponInput}
          onChangeText={(value) => { setCouponInput(value.toUpperCase()); setCouponMessage(""); }}
          placeholder="Enter coupon code"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          style={styles.couponInput}
        />
        <Pressable onPress={sameCodeIsApplied ? () => void removeCoupon() : () => void applyCoupon()} style={styles.couponButton}>
          <Text style={styles.couponButtonText}>{sameCodeIsApplied ? "Remove" : "Apply"}</Text>
        </Pressable>
      </View>
      {couponMessage ? <Text style={styles.couponMessage}>{couponMessage}</Text> : null}
      {appliedCoupon ? <Text style={styles.couponHint}>{appliedCoupon} is applied. Apply another code to replace it.</Text> : <Text style={styles.couponHint}>Try FRESH40, MEALORA0, or BOWL25</Text>}
    </View>
  );

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} hitSlop={8}><Text style={styles.back}>‹  Continue browsing</Text></Pressable>
        <Text style={styles.eyebrow}>YOUR ORDER</Text>
        <View style={styles.heading}>
          <View>
            <Text style={styles.title}>Your cart</Text>
            <Text style={styles.subtitle}>{cart.items.length ? `${cart.count} item${cart.count === 1 ? "" : "s"} ready to checkout` : "A delicious order starts here."}</Text>
          </View>
          <View style={styles.bag}><Text style={styles.bagText}>▤</Text></View>
        </View>
        {cart.items.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyPlate}><Text style={styles.emptyEmoji}>✦</Text></View>
            <Text style={styles.emptyTitle}>Your cart is waiting</Text>
            <Text style={styles.emptyCopy}>Add something delicious from a nearby restaurant and it will appear here.</Text>
            {couponCard}
            <Pressable onPress={() => router.replace("/")} style={styles.primary}>
              <Text style={styles.primaryText}>Explore restaurants</Text><Text style={styles.primaryArrow}>›</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.restaurantBanner}>
              <View style={styles.restaurantMark}><Text style={styles.restaurantMarkText}>{cart.items[0].restaurantSlug.slice(0, 1).toUpperCase()}</Text></View>
              <View style={styles.restaurantCopy}>
                <Text style={styles.restaurantName}>{cart.items[0].restaurantSlug.replaceAll("-", " ")}</Text>
                <Text style={styles.restaurantMeta}>Freshly prepared · Delivery</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </View>
            <View style={styles.itemList}>
              {cart.items.map((item) => (
                <View key={item.id} style={styles.item}>
                  <Image source={normalizeImageSource(item.imageUrl, { uri: cartImage })} style={styles.itemImage} />
                  <View style={styles.itemCopy}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    {item.customizations?.length ? <Text style={styles.customizations}>{item.customizations.flatMap((group) => group.optionNames).join(" · ")}</Text> : <Text style={styles.customizations}>Freshly prepared</Text>}
                    <Text style={styles.itemPrice}>₹{Math.round(item.priceMinor / 100)} each</Text>
                  </View>
                  <View style={styles.controls}>
                    <Pressable accessibilityLabel={`Decrease ${item.name}`} onPress={() => cart.remove(item.id)} style={styles.control}><Text style={styles.controlText}>−</Text></Pressable>
                    <Text style={styles.quantity}>{item.quantity}</Text>
                    <Pressable accessibilityLabel={`Increase ${item.name}`} onPress={() => cart.add({ id: item.id, menuItemId: item.menuItemId, name: item.name, priceMinor: item.priceMinor, restaurantSlug: item.restaurantSlug, restaurantId: item.restaurantId, imageUrl: item.imageUrl, customizations: item.customizations })} style={styles.control}><Text style={styles.controlText}>+</Text></Pressable>
                  </View>
                </View>
              ))}
            </View>
            {couponCard}
            <View style={styles.summary}>
              <Text style={styles.summaryTitle}>Bill details</Text>
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Item total</Text><Text style={styles.summaryValue}>₹{Math.round(cart.totalMinor / 100)}</Text></View>
              <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Delivery fee</Text><Text style={styles.summaryValue}>{deliveryMinor ? `₹${Math.round(deliveryMinor / 100)}` : "Free"}</Text></View>
              {discount > 0 && <View style={styles.summaryRow}><Text style={styles.summaryLabel}>Coupon discount</Text><Text style={styles.discountValue}>−₹{Math.round(discount / 100)}</Text></View>}
              <View style={styles.divider} />
              <View style={styles.summaryRow}><Text style={styles.totalLabel}>To pay</Text><Text style={styles.totalValue}>₹{Math.round(totalMinor / 100)}</Text></View>
            </View>
            <Pressable onPress={() => auth.user ? router.push("/checkout") : router.push("/login")} style={[styles.checkout, !auth.user && styles.checkoutDisabled]}>
              <Text style={styles.checkoutText}>{auth.user ? "Choose delivery address" : "Enter mobile number to order"}</Text><Text style={styles.checkoutArrow}>›</Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </View>
  );
}
const styles = StyleSheet.create({ screen: { backgroundColor: colors.canvas, flex: 1 }, content: { padding: spacing.xl, paddingBottom: 50, paddingTop: 52 }, back: { color: colors.green, fontSize: 14, fontWeight: "800", marginBottom: 26 }, eyebrow: { color: colors.coral, fontSize: 11, fontWeight: "900", letterSpacing: 1.8 }, heading: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 7 }, title: { color: colors.ink, fontSize: 34, fontWeight: "900" }, subtitle: { color: colors.muted, fontSize: 13, marginTop: 4 }, bag: { alignItems: "center", backgroundColor: colors.peach, borderRadius: 22, height: 44, justifyContent: "center", width: 44 }, bagText: { color: colors.coral, fontSize: 21, fontWeight: "900" }, restaurantBanner: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, flexDirection: "row", marginTop: 24, padding: 13 }, restaurantMark: { alignItems: "center", backgroundColor: colors.greenSoft, borderRadius: 13, height: 44, justifyContent: "center", width: 44 }, restaurantMarkText: { color: colors.green, fontSize: 18, fontWeight: "900" }, restaurantCopy: { flex: 1, marginLeft: 11 }, restaurantName: { color: colors.ink, fontSize: 15, fontWeight: "900", textTransform: "capitalize" }, restaurantMeta: { color: colors.muted, fontSize: 11, marginTop: 4 }, chevron: { color: colors.coral, fontSize: 25 }, itemList: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, marginTop: 12, paddingHorizontal: 13 }, item: { alignItems: "center", borderBottomColor: colors.border, borderBottomWidth: 1, flexDirection: "row", paddingVertical: 14 }, itemImage: { borderRadius: 12, height: 60, marginRight: 11, width: 60 }, itemCopy: { flex: 1 }, itemName: { color: colors.ink, fontSize: 15, fontWeight: "900" }, customizations: { color: colors.green, fontSize: 11, marginTop: 4 }, itemPrice: { color: colors.muted, fontSize: 11, marginTop: 5 }, controls: { alignItems: "center", flexDirection: "row" }, control: { alignItems: "center", borderColor: colors.coral, borderRadius: 11, borderWidth: 1, height: 29, justifyContent: "center", width: 29 }, controlText: { color: colors.coral, fontSize: 20, lineHeight: 22 }, quantity: { color: colors.ink, fontSize: 14, fontWeight: "900", paddingHorizontal: 10 }, couponCard: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, marginTop: 16, padding: 14 }, couponHeading: { alignItems: "center", flexDirection: "row" }, couponIcon: { alignItems: "center", backgroundColor: colors.greenSoft, borderRadius: 13, color: colors.green, fontSize: 17, fontWeight: "900", height: 26, paddingTop: 3, textAlign: "center", width: 26 }, couponTitle: { color: colors.ink, fontSize: 14, fontWeight: "900", marginLeft: 8 }, couponRow: { alignItems: "center", flexDirection: "row", marginTop: 10 }, couponInput: { backgroundColor: colors.canvas, borderColor: colors.border, borderRadius: 11, borderWidth: 1, color: colors.ink, flex: 1, fontSize: 13, paddingHorizontal: 12, paddingVertical: 11 }, couponButton: { backgroundColor: colors.green, borderRadius: 11, marginLeft: 8, paddingHorizontal: 15, paddingVertical: 12 }, couponButtonText: { color: colors.yellow, fontSize: 12, fontWeight: "900" }, couponMessage: { color: colors.green, fontSize: 11, marginTop: 8 }, couponHint: { color: colors.muted, fontSize: 10, marginTop: 8 }, summary: { ...shadows.card, backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, marginTop: 16, padding: 17 }, summaryTitle: { color: colors.ink, fontSize: 16, fontWeight: "900", marginBottom: 4 }, summaryRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginTop: 11 }, summaryLabel: { color: colors.muted, fontSize: 13 }, summaryValue: { color: colors.ink, fontSize: 13 }, discountValue: { color: colors.green, fontSize: 13, fontWeight: "800" }, divider: { backgroundColor: colors.border, height: 1, marginVertical: 15 }, totalLabel: { color: colors.ink, fontSize: 17, fontWeight: "900" }, totalValue: { color: colors.coral, fontSize: 21, fontWeight: "900" }, checkout: { alignItems: "center", backgroundColor: colors.coral, borderRadius: radii.md, flexDirection: "row", justifyContent: "center", marginTop: 16, padding: 16 }, checkoutDisabled: { backgroundColor: "#B9C2BC" }, checkoutText: { color: colors.surface, fontSize: 15, fontWeight: "900" }, checkoutArrow: { color: colors.surface, fontSize: 23, lineHeight: 18, marginLeft: 8 }, empty: { alignItems: "center", paddingHorizontal: 18, paddingTop: 100 }, emptyPlate: { alignItems: "center", backgroundColor: colors.peach, borderRadius: 42, height: 84, justifyContent: "center", width: 84 }, emptyEmoji: { color: colors.coral, fontSize: 35 }, emptyTitle: { color: colors.ink, fontSize: 22, fontWeight: "900", marginTop: 20 }, emptyCopy: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 8, textAlign: "center" }, primary: { alignItems: "center", backgroundColor: colors.coral, borderRadius: radii.md, flexDirection: "row", marginTop: 24, paddingHorizontal: 18, paddingVertical: 14 }, primaryText: { color: colors.surface, fontWeight: "900" }, primaryArrow: { color: colors.surface, fontSize: 21, lineHeight: 15, marginLeft: 8 } });
