import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const notifications = [
  { icon: "silverware-fork-knife", title: "Fresh picks are waiting", copy: "Discover popular meals from restaurants near you.", time: "Today" },
  { icon: "map-marker-check-outline", title: "Delivery updates", copy: "Your order updates will appear here when you place an order.", time: "Today" },
  { icon: "tag-outline", title: "New offers nearby", copy: "Browse Mealora deals and save on your next order.", time: "Yesterday" },
] as const;

export default function NotificationsScreen() {
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <Pressable onPress={() => router.back()} style={styles.back}>
          <MaterialCommunityIcons name="arrow-left" size={20} color="#123D32" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <View style={styles.headingRow}>
          <View>
            <Text style={styles.eyebrow}>MEALORA UPDATES</Text>
            <Text style={styles.title}>Notifications</Text>
          </View>
          <View style={styles.bell}><MaterialCommunityIcons name="bell-outline" size={25} color="#123D32" /></View>
        </View>
        <View style={styles.list}>
          {notifications.map((item) => (
            <Pressable key={item.title} onPress={() => router.push("/")} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <View style={styles.iconBubble}><MaterialCommunityIcons name={item.icon} size={22} color="#123D32" /></View>
              <View style={styles.copy}><Text style={styles.rowTitle}>{item.title}</Text><Text style={styles.rowCopy}>{item.copy}</Text><Text style={styles.time}>{item.time}</Text></View>
              <MaterialCommunityIcons name="chevron-right" size={20} color="#E85D3F" />
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: "#F5F2EA", flex: 1 },
  content: { paddingBottom: 40, paddingHorizontal: 18, paddingTop: 58 },
  back: { alignItems: "center", alignSelf: "flex-start", flexDirection: "row", marginBottom: 28 },
  backText: { color: "#123D32", fontSize: 14, fontWeight: "800", marginLeft: 6 },
  headingRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between", marginBottom: 20 },
  eyebrow: { color: "#E85D3F", fontSize: 10, fontWeight: "900", letterSpacing: 1.6 },
  title: { color: "#14231D", fontSize: 30, fontWeight: "900", marginTop: 6 },
  bell: { alignItems: "center", backgroundColor: "#C9EE62", borderRadius: 28, height: 56, justifyContent: "center", width: 56 },
  list: { backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 20, borderWidth: 1, paddingHorizontal: 14 },
  row: { alignItems: "center", borderBottomColor: "#EDE9E1", borderBottomWidth: 1, flexDirection: "row", minHeight: 92, paddingVertical: 12 },
  pressed: { opacity: 0.65 },
  iconBubble: { alignItems: "center", backgroundColor: "#DDEBCB", borderRadius: 21, height: 42, justifyContent: "center", width: 42 },
  copy: { flex: 1, marginLeft: 12, marginRight: 6 },
  rowTitle: { color: "#14231D", fontSize: 14, fontWeight: "900" },
  rowCopy: { color: "#68766E", fontSize: 11, lineHeight: 15, marginTop: 3 },
  time: { color: "#E85D3F", fontSize: 10, fontWeight: "800", marginTop: 5 },
});
