import { useCallback, useEffect, useState } from "react";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useAuth } from "../state/auth";
import { money, roleApi, type PartnerAccount, type PartnerOrder } from "../services/role-api";

function nextActions(status: string) {
  if (["PLACED", "PENDING", "NEW"].includes(status)) return ["accept", "reject"] as const;
  if (["ACCEPTED", "CONFIRMED"].includes(status)) return ["start-preparing"] as const;
  if (["PREPARING", "IN_PREPARATION"].includes(status)) return ["mark-ready"] as const;
  return [] as const;
}

export default function PartnerScreen() {
  const auth = useAuth();
  const [account, setAccount] = useState<PartnerAccount | null>(null);
  const [orders, setOrders] = useState<PartnerOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [busyOrder, setBusyOrder] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const token = await auth.token();
    if (!token) return;
    setLoading(true);
    try {
      const [nextAccount, nextOrders] = await Promise.all([roleApi.partnerMe(token), roleApi.partnerOrders(token)]);
      setAccount(nextAccount);
      setOrders(nextOrders);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Partner workspace could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, [auth]);

  useEffect(() => { void load(); }, [load]);

  const transition = async (orderId: string, action: "accept" | "reject" | "start-preparing" | "mark-ready") => {
    const token = await auth.token();
    if (!token) return;
    setBusyOrder(orderId);
    setMessage("");
    try {
      await roleApi.partnerTransition(token, orderId, action);
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Order status could not be updated.");
    } finally {
      setBusyOrder("");
    }
  };

  return <View style={styles.screen}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.content}>
    <Pressable onPress={() => router.push("/workspaces")}><Text style={styles.back}>‹ Workspaces</Text></Pressable>
    <Text style={styles.eyebrow}>RESTAURANT PARTNER</Text><Text style={styles.title}>Run your restaurant.</Text><Text style={styles.subtitle}>Keep your menu visible, accept new orders, and move every meal through preparation.</Text>
    {!auth.user ? <View style={styles.empty}><Text style={styles.emptyTitle}>Partner sign-in required</Text><Text style={styles.emptyCopy}>Connect a restaurant partner account to manage restaurants and orders.</Text></View> : loading ? <ActivityIndicator color="#E85D3F" style={styles.loader} /> : <>
      <Text style={styles.section}>Your restaurants</Text>
      {account?.restaurants.length ? account.restaurants.map((restaurant) => <View style={styles.restaurant} key={restaurant.id}><View style={styles.restaurantIcon}><MaterialCommunityIcons name="storefront-outline" size={22} color="#123D32" /></View><View style={styles.flex}><Text style={styles.restaurantName}>{restaurant.displayName}</Text><Text style={styles.muted}>{restaurant.cuisines.join(" · ") || "Restaurant"}</Text><Text style={styles.muted}>{restaurant.approvalStatus} · {restaurant.publicationStatus}</Text></View><View style={[styles.status, restaurant.operationalStatus === "OPEN" && styles.statusOpen]}><Text style={styles.statusText}>{restaurant.operationalStatus}</Text></View></View>) : <View style={styles.empty}><Text style={styles.emptyTitle}>No restaurants connected</Text><Text style={styles.emptyCopy}>Restaurant onboarding will be available in the upcoming Mealora Restaurant app.</Text></View>}
      <Text style={styles.section}>Incoming orders</Text>
      {orders.length === 0 ? <View style={styles.empty}><Text style={styles.emptyTitle}>No orders right now</Text><Text style={styles.emptyCopy}>New customer orders will appear here.</Text></View> : orders.map((order) => { const actions = nextActions(order.status); return <View style={styles.order} key={order.id}><View style={styles.row}><View style={styles.flex}><Text style={styles.orderNo}>{order.orderNumber}</Text><Text style={styles.muted}>{order.merchant.name} · {order.status.replaceAll("_", " ")}</Text></View><Text style={styles.amount}>{money(order.totals?.finalTotalMinor ?? 0)}</Text></View>{actions.length > 0 && <View style={styles.actions}>{actions.map((action) => <Pressable key={action} disabled={busyOrder === order.id} onPress={() => void transition(order.id, action)} style={[styles.action, busyOrder === order.id && styles.disabled]}><Text style={styles.actionText}>{busyOrder === order.id ? "Updating…" : action.replaceAll("-", " ")}</Text></Pressable>)}</View>}</View>; })}
    </>}{message ? <Text style={styles.message}>{message}</Text> : null}
  </ScrollView></View>;
}

const styles = StyleSheet.create({ screen: { backgroundColor: "#F5F2EA", flex: 1 }, content: { padding: 22, paddingBottom: 44, paddingTop: 52 }, back: { color: "#123D32", fontSize: 14, fontWeight: "800", marginBottom: 28 }, eyebrow: { color: "#E85D3F", fontSize: 11, fontWeight: "900", letterSpacing: 1.8 }, title: { color: "#17211C", fontSize: 31, fontWeight: "900", marginTop: 10 }, subtitle: { color: "#68766E", fontSize: 14, lineHeight: 21, marginTop: 7 }, section: { color: "#17211C", fontSize: 19, fontWeight: "900", marginTop: 26 }, restaurant: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 16, borderWidth: 1, flexDirection: "row", marginTop: 11, padding: 14 }, restaurantIcon: { alignItems: "center", backgroundColor: "#DDEBCB", borderRadius: 13, height: 44, justifyContent: "center", width: 44 }, restaurantName: { color: "#17211C", fontSize: 15, fontWeight: "900" }, flex: { flex: 1, marginLeft: 12 }, muted: { color: "#68766E", fontSize: 11, marginTop: 4 }, status: { backgroundColor: "#FFF0E9", borderRadius: 8, paddingHorizontal: 7, paddingVertical: 5 }, statusOpen: { backgroundColor: "#DDEBCB" }, statusText: { color: "#2F805B", fontSize: 9, fontWeight: "900" }, order: { backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 16, borderWidth: 1, marginTop: 11, padding: 15 }, row: { alignItems: "center", flexDirection: "row" }, orderNo: { color: "#17211C", fontSize: 15, fontWeight: "900" }, amount: { color: "#123D32", fontSize: 15, fontWeight: "900" }, actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 }, action: { backgroundColor: "#E85D3F", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10 }, actionText: { color: "#FFFDF8", fontSize: 11, fontWeight: "900", textTransform: "capitalize" }, disabled: { opacity: 0.55 }, empty: { backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 16, borderWidth: 1, marginTop: 18, padding: 18 }, emptyTitle: { color: "#17211C", fontSize: 16, fontWeight: "900" }, emptyCopy: { color: "#68766E", fontSize: 13, lineHeight: 19, marginTop: 5 }, loader: { marginTop: 32 }, message: { color: "#B74732", fontSize: 13, lineHeight: 19, marginTop: 16 } });
