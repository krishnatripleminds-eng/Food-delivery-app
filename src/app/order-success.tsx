import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const LOCAL_ORDERS_KEY = 'mealora.local.orders';

export default function OrderSuccessScreen() {
  const { orderId, orderNumber, total, restaurant, placedAt, itemCount, offline } = useLocalSearchParams<{ orderId?: string; orderNumber?: string; total?: string; restaurant?: string; placedAt?: string; itemCount?: string; offline?: string }>();
  const restaurantName = (restaurant ?? 'your restaurant').replaceAll('-', ' ');
  useEffect(() => { if (!orderNumber) return; void (async () => { const saved = await AsyncStorage.getItem(LOCAL_ORDERS_KEY).catch(() => null); const orders = saved ? JSON.parse(saved) as Array<Record<string, unknown>> : []; const id = orderId || `local-${orderNumber}`; const next = [{ id, orderNumber, status: 'PENDING', merchant: { name: restaurantName }, totals: { finalTotalMinor: Math.round(Number(total ?? 0) * 100) }, createdAt: placedAt ?? new Date().toISOString(), estimatedDeliveryTime: '18–25 minutes' }, ...orders.filter((item) => item.id !== id)].slice(0, 20); await AsyncStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(next)); })(); }, [orderId, orderNumber, placedAt, restaurantName, total]);
  const trackOrder = () => router.replace({ pathname: '/order-tracking', params: { orderId: orderId ?? '', orderNumber: orderNumber ?? '', restaurant: restaurant ?? '', placedAt: placedAt ?? '', itemCount: itemCount ?? '', offline: offline ?? '0' } });
  const placedLabel = placedAt ? new Date(placedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Just now';
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.successIcon}><MaterialCommunityIcons name="check" size={42} color="#123D32" /></View>
        <Text style={styles.eyebrow}>ORDER CONFIRMED</Text>
        <Text style={styles.title}>Your meal is{`\n`}on its way.</Text>
        <Text style={styles.subtitle}>{offline === '1' ? `Order ${orderNumber ?? ''} is saved on this device. Connect the server to sync it for live tracking.` : orderNumber ? `Order ${orderNumber} has been placed successfully.` : 'Your order has been placed successfully.'}</Text>
        <View style={styles.card}>
          <View style={styles.cardRow}><View style={styles.rowIcon}><MaterialCommunityIcons name="silverware-fork-knife" size={19} color="#123D32" /></View><View style={styles.rowCopy}><Text style={styles.label}>Restaurant</Text><Text style={styles.value}>{restaurantName}</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.cardRow}><View style={styles.rowIcon}><MaterialCommunityIcons name="clock-outline" size={19} color="#123D32" /></View><View style={styles.rowCopy}><Text style={styles.label}>Estimated delivery</Text><Text style={styles.value}>25–35 minutes</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.cardRow}><View style={styles.rowIcon}><MaterialCommunityIcons name="calendar-check-outline" size={19} color="#123D32" /></View><View style={styles.rowCopy}><Text style={styles.label}>Order placed</Text><Text style={styles.value}>{placedLabel} · {itemCount ?? '1'} item{itemCount === '1' ? '' : 's'}</Text></View></View>
          <View style={styles.divider} />
          <View style={styles.cardRow}><View style={styles.rowIcon}><MaterialCommunityIcons name="cash" size={19} color="#123D32" /></View><View style={styles.rowCopy}><Text style={styles.label}>Payment</Text><Text style={styles.value}>Cash on delivery · ₹{total ?? '—'}</Text></View></View>
        </View>
        <View style={styles.info}><MaterialCommunityIcons name="bell-check-outline" size={22} color="#123D32" /><View style={styles.infoCopy}><Text style={styles.infoTitle}>We’ll keep you updated</Text><Text style={styles.infoText}>You can follow preparation and delivery progress from your order details.</Text></View></View>
        <Pressable onPress={trackOrder} style={styles.primary}><Text style={styles.primaryText}>Track my order</Text><MaterialCommunityIcons name="arrow-right" size={20} color="#FFFDF8" /></Pressable>
        <Pressable onPress={() => router.replace('/')} style={styles.secondary}><Text style={styles.secondaryText}>Back to home</Text></Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: '#F5F2EA', flex: 1 },
  content: { alignItems: 'center', padding: 22, paddingBottom: 48, paddingTop: 92 },
  successIcon: { alignItems: 'center', backgroundColor: '#C9EE62', borderRadius: 42, height: 84, justifyContent: 'center', width: 84 },
  eyebrow: { color: '#E85D3F', fontSize: 11, fontWeight: '900', letterSpacing: 1.8, marginTop: 28 },
  title: { color: '#14231D', fontSize: 35, fontWeight: '900', lineHeight: 40, marginTop: 9, textAlign: 'center' },
  subtitle: { color: '#68766E', fontSize: 14, lineHeight: 20, marginTop: 9, textAlign: 'center' },
  card: { backgroundColor: '#FFFDF8', borderColor: '#E2E1D6', borderRadius: 20, borderWidth: 1, marginTop: 28, paddingHorizontal: 16, width: '100%' },
  cardRow: { alignItems: 'center', flexDirection: 'row', paddingVertical: 14 },
  rowIcon: { alignItems: 'center', backgroundColor: '#DDEBCB', borderRadius: 20, height: 40, justifyContent: 'center', width: 40 },
  rowCopy: { flex: 1, marginLeft: 12 },
  label: { color: '#68766E', fontSize: 11 },
  value: { color: '#14231D', fontSize: 14, fontWeight: '900', marginTop: 3, textTransform: 'capitalize' },
  divider: { backgroundColor: '#EDE9E1', height: 1 },
  info: { alignItems: 'flex-start', backgroundColor: '#DDEBCB', borderRadius: 17, flexDirection: 'row', marginTop: 15, padding: 15, width: '100%' },
  infoCopy: { flex: 1, marginLeft: 10 },
  infoTitle: { color: '#123D32', fontSize: 13, fontWeight: '900' },
  infoText: { color: '#476A53', fontSize: 11, lineHeight: 16, marginTop: 3 },
  primary: { alignItems: 'center', backgroundColor: '#E85D3F', borderRadius: 14, flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 24, minHeight: 52, width: '100%' },
  primaryText: { color: '#FFFDF8', fontSize: 14, fontWeight: '900' },
  secondary: { alignItems: 'center', borderColor: '#123D32', borderRadius: 14, borderWidth: 1.2, justifyContent: 'center', marginTop: 10, minHeight: 50, width: '100%' },
  secondaryText: { color: '#123D32', fontSize: 14, fontWeight: '900' },
});
