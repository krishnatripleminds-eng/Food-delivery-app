import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { listOrders } from "../services/restaurant-api";
import { loadNotifications, markNotificationsRead, syncOrderNotifications, type MealoraNotification } from "../services/notifications";
import { useAuth } from "../state/auth";

const statusIcons: Record<string, keyof typeof MaterialCommunityIcons.glyphMap> = {
  PENDING: "receipt-text-outline",
  PLACED: "receipt-text-outline",
  CONFIRMED: "check-circle-outline",
  ACCEPTED: "check-circle-outline",
  PREPARING: "pot-steam-outline",
  READY_FOR_PICKUP: "food-takeout-box-outline",
  ASSIGNED: "moped-outline",
  PICKED_UP: "moped-outline",
  OUT_FOR_DELIVERY: "map-marker-path",
  DELIVERED: "check-circle-outline",
  CANCELLED: "close-circle-outline",
  REJECTED: "close-circle-outline",
};

function formatTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently";
  return date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

export default function NotificationsScreen() {
  const auth = useAuth();
  const [notifications, setNotifications] = useState<MealoraNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const userId = auth.user?.uid;
    void (async () => {
      if (!userId) { if (active) setLoading(false); return; }
      let current = await loadNotifications(userId);
      const token = await auth.token();
      if (token) {
        const orders = await listOrders(token).catch(() => null);
        if (orders) current = await syncOrderNotifications(userId, orders);
      }
      if (active) { setNotifications(current); setLoading(false); }
      await markNotificationsRead(userId);
    })();
    return () => { active = false; };
  }, [auth]);

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="arrow-left" size={20} color="#123D32" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.headingRow}>
          <View><Text style={styles.eyebrow}>Order updates</Text><Text style={styles.title}>Notifications</Text></View>
          <View style={styles.bell}><MaterialCommunityIcons name="bell-outline" size={25} color="#123D32" /></View>
        </View>
        {loading ? (
          <ActivityIndicator color="#B74732" style={styles.loader} />
        ) : notifications.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}><MaterialCommunityIcons name="bell-check-outline" size={28} color="#123D32" /></View>
            <Text style={styles.emptyTitle}>You’re all caught up</Text>
            <Text style={styles.emptyCopy}>Real order and delivery updates will appear here when there is something new</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {notifications.map((item, index) => (
              <Pressable key={item.id} onPress={() => item.orderId.startsWith("local-") ? router.push("/orders") : router.push(`/orders/${item.orderId}`)} style={({ pressed }) => [styles.row, index === notifications.length - 1 && styles.lastRow, pressed && styles.pressed]}>
                <View style={styles.iconBubble}><MaterialCommunityIcons name={statusIcons[item.status] ?? "bell-outline"} size={21} color="#123D32" /></View>
                <View style={styles.rowCopyWrap}>
                  <View style={styles.rowTitleLine}><Text style={styles.rowTitle}>{item.title}</Text>{!item.read && <View style={styles.unreadDot} />}</View>
                  <Text style={styles.rowCopy}>{item.copy}</Text>
                  <Text style={styles.time}>Order {item.orderNumber} · {formatTime(item.createdAt)}</Text>
                </View>
                <MaterialCommunityIcons name="chevron-right" size={20} color="#B74732" />
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: "#F7F4EE", flex: 1 },
  content: { paddingBottom: 40, paddingHorizontal: 20, paddingTop: 58 },
  back: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", marginBottom: 28 },
  backText: { color: "#123D32", fontSize: 14, fontWeight: "600", marginLeft: 6 },
  headingRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
  eyebrow: { color: "#68766E", fontSize: 12, fontWeight: "500" },
  title: { color: "#1F2A25", fontSize: 30, fontWeight: "600", marginTop: 4 },
  bell: { alignItems: "center", backgroundColor: "#EDE8DE", borderRadius: 14, height: 52, justifyContent: "center", width: 52 },
  loader: { marginTop: 72 },
  empty: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 16, borderWidth: 1, paddingHorizontal: 28, paddingVertical: 40 },
  emptyIcon: { alignItems: "center", backgroundColor: "#EDE8DE", borderRadius: 14, height: 52, justifyContent: "center", width: 52 },
  emptyTitle: { color: "#1F2A25", fontSize: 18, fontWeight: "600", marginTop: 16 },
  emptyCopy: { color: "#68766E", fontSize: 13, lineHeight: 20, marginTop: 8, textAlign: "center" },
  list: { backgroundColor: "#FFFDF8", borderColor: "#E5DED2", borderRadius: 16, borderWidth: 1, paddingHorizontal: 14 },
  row: { alignItems: "center", borderBottomColor: "#EDE9E1", borderBottomWidth: 1, flexDirection: "row", minHeight: 96, paddingVertical: 14 },
  lastRow: { borderBottomWidth: 0 },
  pressed: { opacity: 0.72 },
  iconBubble: { alignItems: "center", backgroundColor: "#EDE8DE", borderRadius: 12, height: 44, justifyContent: "center", width: 44 },
  rowCopyWrap: { flex: 1, marginLeft: 12, marginRight: 6 },
  rowTitleLine: { alignItems: "center", flexDirection: "row" },
  rowTitle: { color: "#1F2A25", fontSize: 14, fontWeight: "600" },
  unreadDot: { backgroundColor: "#C65338", borderRadius: 4, height: 7, marginLeft: 7, width: 7 },
  rowCopy: { color: "#68766E", fontSize: 12, lineHeight: 17, marginTop: 4 },
  time: { color: "#7B7266", fontSize: 10, marginTop: 6 },
});
