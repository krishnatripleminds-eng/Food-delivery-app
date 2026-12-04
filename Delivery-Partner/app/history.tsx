import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomNav, palette as c } from '../src/components/BottomNav';
import { deliveryApi, type DeliveryAssignment } from '../src/services/api';
import { useAuth } from '../src/state/auth';

function stamp(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default function HistoryScreen() {
  const auth = useAuth();
  const [items, setItems] = useState<DeliveryAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    const token = await auth.token();
    if (!token) { router.replace('/login'); return; }
    try { setItems(await deliveryApi.history(token)); setMessage(''); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'History could not be loaded.'); }
    finally { setLoading(false); }
  }, [auth]);
  useEffect(() => { void load(); }, [load]);

  return <View style={styles.screen}>
    <StatusBar style="dark" />
    <ScrollView contentContainerStyle={styles.content}>
      <Text style={styles.eyebrow}>YOUR ROUTE RECORD</Text>
      <Text style={styles.title}>Delivery history</Text>
      <Text style={styles.subtitle}>Completed drops, order contents, addresses, and timestamps.</Text>
      {loading ? <ActivityIndicator color={c.coral} style={styles.loader} /> : items.length ? items.map((item) => {
        const deliveredAt = stamp(item.deliveredAt) ?? stamp(item.updatedAt);
        const pickup = [item.restaurant.pickupAddressLine1, item.restaurant.locality, item.restaurant.city].filter(Boolean).join(', ') || item.restaurant.area;
        const dropoff = [item.dropoff.addressLine1, item.dropoff.addressLine2, item.dropoff.city, item.dropoff.state, item.dropoff.postalCode].filter(Boolean).join(', ');
        return <Pressable key={item.id} onPress={() => router.push({ pathname: '/assignment/[id]', params: { id: item.id } })} style={styles.card}>
          <View style={styles.row}>
            <View style={styles.icon}><MaterialCommunityIcons name="check" size={20} color="#23815E" /></View>
            <View style={styles.flex}>
              <Text style={styles.order}>ORDER {item.orderNumber}</Text>
              <Text style={styles.restaurant}>{item.restaurant.name}</Text>
              <Text style={styles.muted}>{deliveredAt ? `Delivered · ${deliveredAt}` : 'Delivered · time not recorded'}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={c.coral} />
          </View>
          <View style={styles.routeBlock}>
            <Text style={styles.routeLine}><Text style={styles.routeLabel}>PICKUP  </Text>{pickup}</Text>
            <Text style={styles.routeLine}><Text style={styles.routeLabel}>DROP-OFF  </Text>{dropoff || item.dropoff.city}</Text>
          </View>
          <Text style={styles.itemsTitle}>Order contents</Text>
          {item.items.length ? item.items.map((part, index) => <Text key={`${part.name}-${index}`} style={styles.item}>{part.quantity} × {part.name}</Text>) : <Text style={styles.item}>Item details unavailable</Text>}
          <View style={styles.timeGrid}>
            <Time label="Order placed" value={item.orderPlacedAt ?? item.createdAt} />
            <Time label="Accepted" value={item.acceptedAt} />
            <Time label="Picked up" value={item.pickedUpAt} />
            <Time label="Delivered" value={item.deliveredAt ?? item.updatedAt} />
          </View>
        </Pressable>;
      }) : <View style={styles.empty}><MaterialCommunityIcons name="map-marker-path" size={28} color={c.green} /><Text style={styles.emptyTitle}>Your first delivery starts here</Text><Text style={styles.emptyCopy}>Completed deliveries will show their items, pickup and drop-off addresses, and recorded times here.</Text></View>}
      {message ? <Text style={styles.error}>{message}</Text> : null}
    </ScrollView>
    <BottomNav active="history" />
  </View>;
}

function Time({ label, value }: { label: string; value?: string | null }) {
  const formatted = stamp(value);
  return <View style={styles.timeCell}><Text style={styles.timeLabel}>{label}</Text><Text style={styles.timeValue}>{formatted ?? '—'}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { backgroundColor: c.bg, flex: 1 }, content: { padding: 20, paddingBottom: 25, paddingTop: 62 },
  eyebrow: { color: c.coral, fontSize: 10, fontWeight: '900', letterSpacing: 1.6 }, title: { color: c.ink, fontSize: 30, fontWeight: '900', marginTop: 7 },
  subtitle: { color: c.muted, fontSize: 12, lineHeight: 18, marginTop: 5 }, loader: { marginTop: 35 },
  card: { backgroundColor: c.surface, borderColor: c.line, borderRadius: 16, borderWidth: 1, marginTop: 12, padding: 14 },
  row: { alignItems: 'center', flexDirection: 'row' }, icon: { alignItems: 'center', backgroundColor: '#EAF2D8', borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }, flex: { flex: 1, marginLeft: 10 },
  order: { color: c.coral, fontSize: 9, fontWeight: '900', letterSpacing: 0.7 }, restaurant: { color: c.ink, fontSize: 14, fontWeight: '900', marginTop: 3 }, muted: { color: c.muted, fontSize: 10, lineHeight: 15, marginTop: 4 },
  routeBlock: { backgroundColor: '#F5F6F0', borderRadius: 11, marginTop: 13, padding: 10, gap: 7 }, routeLine: { color: c.ink, fontSize: 11, lineHeight: 16 }, routeLabel: { color: c.green, fontSize: 9, fontWeight: '900' },
  itemsTitle: { color: c.ink, fontSize: 11, fontWeight: '900', marginTop: 13 }, item: { color: c.muted, fontSize: 11, marginTop: 5 },
  timeGrid: { borderTopColor: c.line, borderTopWidth: 1, flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, paddingTop: 10 }, timeCell: { marginBottom: 8, width: '50%' }, timeLabel: { color: c.muted, fontSize: 9, fontWeight: '700' }, timeValue: { color: c.ink, fontSize: 10, marginTop: 3 },
  empty: { alignItems: 'center', backgroundColor: c.surface, borderColor: c.line, borderRadius: 17, borderWidth: 1, marginTop: 22, padding: 22 }, emptyTitle: { color: c.ink, fontSize: 15, fontWeight: '900', marginTop: 11 }, emptyCopy: { color: c.muted, fontSize: 12, lineHeight: 18, marginTop: 5, textAlign: 'center' }, error: { color: c.danger, fontSize: 12, marginTop: 15, textAlign: 'center' },
});
