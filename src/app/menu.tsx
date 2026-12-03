import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useState } from "react";
import * as Updates from "expo-updates";
import { useCart } from "../state/cart";

const menuItems = [
  { icon: "account-circle-outline", title: "My profile", copy: "Personal details and account", route: "/account" },
  { icon: "receipt-text-outline", title: "My orders", copy: "Track current and past orders", route: "/orders" },
  { icon: "heart-outline", title: "Favourites", copy: "Your saved restaurants and dishes", route: "/favorites" },
  { icon: "map-marker-outline", title: "Delivery addresses", copy: "Manage saved delivery locations", route: "/addresses" },
  { icon: "tag-outline", title: "Offers", copy: "Deals and savings near you", route: "/offers" },
  { icon: "cog-outline", title: "Settings", copy: "Notifications, privacy and preferences", route: "/settings" },
  { icon: "help-circle-outline", title: "Help & support", copy: "Get help with your order or account", route: "/help" },
] as const;

export default function MenuScreen() {
  const cart = useCart();
  const [checkingUpdates, setCheckingUpdates] = useState(false);

  const checkForUpdates = async () => {
    if (__DEV__ || !Updates.isEnabled) {
      Alert.alert("App updates unavailable", "Remote updates are available in the installed Mealora preview or production app.");
      return;
    }
    setCheckingUpdates(true);
    try {
      const result = await Updates.checkForUpdateAsync();
      if (!result.isAvailable) {
        Alert.alert("You're up to date", "Mealora is already running the latest available update.");
        return;
      }
      await Updates.fetchUpdateAsync();
      Alert.alert(
        "Mealora update ready",
        cart.hasPendingOrders
          ? "The update is downloaded and will be ready when you next reopen Mealora. Your active delivery will not be interrupted."
          : "The update is downloaded. Restart Mealora now to apply it.",
        cart.hasPendingOrders
          ? [{ text: "Got it", style: "default" }]
          : [{ text: "Later", style: "cancel" }, { text: "Restart now", onPress: () => { void Updates.reloadAsync().catch(() => undefined); } }],
      );
    } catch {
      Alert.alert("Couldn't check for updates", "Check your internet connection and try again.");
    } finally {
      setCheckingUpdates(false);
    }
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topLine}>
          <Pressable onPress={() => router.back()} style={styles.closeButton} accessibilityLabel="Close app menu">
            <MaterialCommunityIcons name="close" size={22} color="#123D32" />
          </Pressable>
          <View style={styles.brandMark}><MaterialCommunityIcons name="silverware-fork-knife" size={21} color="#123D32" /></View>
        </View>
        <Text style={styles.eyebrow}>MEALORA</Text>
        <Text style={styles.title}>App menu</Text>
        <Text style={styles.subtitle}>Everything you need for a smoother food ordering experience.</Text>
        <View style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <View key={item.title}>
              <Pressable onPress={() => router.push(item.route)} style={({ pressed }) => [styles.row, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={item.title}>
                <View style={styles.iconBubble}><MaterialCommunityIcons name={item.icon} size={21} color="#123D32" /></View>
                <View style={styles.copy}><Text style={styles.rowTitle}>{item.title}</Text><Text style={styles.rowCopy}>{item.copy}</Text></View>
                <MaterialCommunityIcons name="chevron-right" size={21} color="#E85D3F" />
              </Pressable>
              {index < menuItems.length - 1 && <View style={styles.divider} />}
            </View>
          ))}
        </View>
        <Pressable onPress={() => void checkForUpdates()} disabled={checkingUpdates} style={({ pressed }) => [styles.updateCard, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="Check for app updates">
          <View style={styles.iconBubble}><MaterialCommunityIcons name="cellphone-arrow-down" size={21} color="#123D32" /></View>
          <View style={styles.copy}>
            <Text style={styles.rowTitle}>{checkingUpdates ? "Checking for updates…" : "App updates"}</Text>
            <Text style={styles.rowCopy}>Check for and install the latest Mealora version</Text>
          </View>
          {checkingUpdates ? <ActivityIndicator color="#123D32" /> : <MaterialCommunityIcons name="chevron-right" size={21} color="#E85D3F" />}
        </Pressable>
        <Pressable onPress={() => router.replace("/")} style={styles.homeButton}>
          <MaterialCommunityIcons name="home-variant-outline" size={19} color="#FFFDF8" />
          <Text style={styles.homeButtonText}>Back to home</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: "#F5F2EA", flex: 1 },
  content: { paddingBottom: 44, paddingHorizontal: 18, paddingTop: 54 },
  topLine: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 28 },
  closeButton: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 15, borderWidth: 1, height: 44, justifyContent: "center", width: 44 },
  brandMark: { alignItems: "center", backgroundColor: "#C9EE62", borderRadius: 22, height: 44, justifyContent: "center", width: 44 },
  eyebrow: { color: "#E85D3F", fontSize: 10, fontWeight: "900", letterSpacing: 1.8 },
  title: { color: "#14231D", fontSize: 32, fontWeight: "900", marginTop: 6 },
  subtitle: { color: "#68766E", fontSize: 13, lineHeight: 19, marginTop: 8, maxWidth: 300 },
  menuCard: { backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 22, borderWidth: 1, marginTop: 24, paddingHorizontal: 14 },
  updateCard: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 18, borderWidth: 1, flexDirection: "row", marginTop: 14, paddingHorizontal: 14, paddingVertical: 13 },
  row: { alignItems: "center", flexDirection: "row", minHeight: 72, paddingVertical: 10 },
  pressed: { opacity: 0.62 },
  iconBubble: { alignItems: "center", backgroundColor: "#DDEBCB", borderRadius: 20, height: 40, justifyContent: "center", width: 40 },
  copy: { flex: 1, marginLeft: 12, marginRight: 6 },
  rowTitle: { color: "#14231D", fontSize: 14, fontWeight: "900" },
  rowCopy: { color: "#68766E", fontSize: 11, marginTop: 3 },
  divider: { backgroundColor: "#EDE9E1", height: 1 },
  homeButton: { alignItems: "center", backgroundColor: "#123D32", borderRadius: 16, flexDirection: "row", justifyContent: "center", marginTop: 18, paddingVertical: 14 },
  homeButtonText: { color: "#FFFDF8", fontSize: 13, fontWeight: "900", marginLeft: 8 },
});
