import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { cancelOrder, getDeliveryLocation, getOrder, getRestaurant, getRestaurantMenu } from '../../services/restaurant-api';
import { useAuth } from '../../state/auth';
import { useCart } from '../../state/cart';

const steps = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'];
const labels: Record<string, string> = { PENDING: 'Order placed', PLACED: 'Order placed', CONFIRMED: 'Restaurant confirmed', ACCEPTED: 'Restaurant confirmed', PREPARING: 'Being prepared', READY_FOR_PICKUP: 'Ready for pickup', ASSIGNED: 'Delivery partner assigned', PICKED_UP: 'Picked up by delivery partner', OUT_FOR_DELIVERY: 'Out for delivery', DELIVERED: 'Delivered' };
const eventLabels: Record<string, string> = { ORDER_PLACED: 'Order placed', ORDER_ACCEPTED: 'Restaurant confirmed', ORDER_PREPARING: 'Preparation started', ORDER_READY_FOR_PICKUP: 'Ready for pickup', ORDER_ASSIGNED: 'Delivery partner assigned', ORDER_PICKED_UP: 'Picked up', ORDER_OUT_FOR_DELIVERY: 'Out for delivery', ORDER_DELIVERED: 'Delivered' };

export default function OrderDetailScreen() {
  const auth = useAuth();
  const cart = useCart();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [order, setOrder] = useState<Awaited<ReturnType<typeof getOrder>> | null>(null);
  const [location, setLocation] = useState<Awaited<ReturnType<typeof getDeliveryLocation>>>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [message, setMessage] = useState('');

  const load = useCallback(async (pull = false) => {
    const token = await auth.token();
    if (!token || !id) { router.replace('/login'); return; }
    pull ? setRefreshing(true) : setLoading(true);
    try {
      const [next, currentLocation] = await Promise.all([getOrder(token, id), getDeliveryLocation(token, id).catch(() => null)]);
      setOrder(next); setLocation(currentLocation); setMessage('');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to load this order.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [auth, id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (order?.status === 'DELIVERED') cart.completeOrder(order.id);
  }, [cart, order?.id, order?.status]);
  useEffect(() => {
    if (!order || ['DELIVERED', 'CANCELLED', 'REJECTED'].includes(order.status)) return;
    const timer = setInterval(() => void load(true), 15000);
    return () => clearInterval(timer);
  }, [load, order?.id, order?.status]);
  useEffect(() => {
    if (!order?.cancellationAvailableUntil) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [order?.cancellationAvailableUntil]);

  const cancellationRemainingSeconds = order?.cancellationAvailableUntil ? Math.max(0, Math.ceil((Date.parse(order.cancellationAvailableUntil) - now) / 1000)) : 0;
  const canCancel = Boolean(order && ['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status) && cancellationRemainingSeconds > 0);

  const openDeliveryRoute = async () => {
    if (!order) return;
    const pickup = order.merchant.pickupAddress;
    const address = order.deliveryAddress;
    const origin = location?.latitude != null && location.longitude != null
      ? `${location.latitude},${location.longitude}`
      : pickup?.latitude != null && pickup.longitude != null
        ? `${pickup.latitude},${pickup.longitude}`
        : [pickup?.addressLine1, pickup?.locality, pickup?.city, order.merchant.name].filter(Boolean).join(', ');
    const destination = address?.latitude != null && address.longitude != null
      ? `${address.latitude},${address.longitude}`
      : [address?.addressLine1, address?.addressLine2, address?.city, address?.state, address?.postalCode].filter(Boolean).join(', ');
    if (!origin || !destination) { setMessage('Route addresses are not available for this order yet.'); return; }
    try { await Linking.openURL(`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`); }
    catch { setMessage('Maps could not be opened on this device.'); }
  };

  const submitCancellation = async (reason: string) => {
    if (!order) return;
    const token = await auth.token();
    if (!token) return;
    setCancelling(true); setMessage('');
    try { await cancelOrder(token, order.id, reason); await load(true); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'This order could not be cancelled.'); }
    finally { setCancelling(false); }
  };

  const requestCancellation = () => {
    if (!order || !canCancel || cancelling) return;
    Alert.alert('Cancel this order?', order.status === 'PREPARING' ? 'Cooking has started. You have a short cancellation grace period remaining.' : 'You can cancel before the restaurant starts preparing it.', [
      { text: 'Keep order', style: 'cancel' },
      { text: 'Cancel order', style: 'destructive', onPress: () => void submitCancellation('Customer changed their mind') },
    ]);
  };

  const reorder = async () => {
    if (!order) return;
    setReordering(true); setMessage('');
    try {
      const [restaurant, menu] = await Promise.all([getRestaurant(order.merchant.id), getRestaurantMenu(order.merchant.id)]);
      const currentItems = menu.categories.flatMap((category) => category.items);
      const unavailable = order.items.filter((item) => !currentItems.some((current) => current.id === item.menuItemId && current.available));
      if (unavailable.length) { setMessage(`Unavailable now: ${unavailable.map((item) => item.name).join(', ')}`); return; }
      for (const item of order.items) {
        const current = currentItems.find((candidate) => candidate.id === item.menuItemId);
        if (!current) continue;
        for (let index = 0; index < item.quantity; index += 1) cart.add({ id: current.id, name: current.name, priceMinor: current.priceMinor, restaurantSlug: order.merchant.id, restaurantId: restaurant.id });
      }
      router.push('/cart');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Reorder could not be prepared.'); }
    finally { setReordering(false); }
  };

  if (loading) return <View style={styles.center}><ActivityIndicator color="#E85D3F" /></View>;
  if (!order) return <View style={styles.center}><Text style={styles.error}>{message || 'Order not found.'}</Text><Pressable onPress={() => router.back()} style={styles.button}><Text style={styles.buttonText}>Go back</Text></Pressable></View>;

  const activeIndex = Math.max(0, steps.indexOf(order.status));
  const cancelHint = order.status === 'PREPARING' ? `Cancellation available for ${Math.floor(cancellationRemainingSeconds / 60)}:${String(cancellationRemainingSeconds % 60).padStart(2, '0')}` : `Cancel within ${Math.ceil(cancellationRemainingSeconds / 60)} min before preparation starts.`;

  return <View style={styles.screen}><StatusBar style="dark" /><ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor="#E85D3F" />} contentContainerStyle={styles.content}>
    <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ Back to orders</Text></Pressable>
    <Text style={styles.eyebrow}>ORDER {order.orderNumber}</Text><Text style={styles.title}>{order.status === 'DELIVERED' ? 'Delivered.' : 'We’re on it.'}</Text>
    <View style={styles.hero}><Text style={styles.heroTitle}>{labels[order.status] ?? order.status.replaceAll('_', ' ')}</Text><Text style={styles.heroEta}>{order.estimatedDeliveryTime ?? 'Tracking updates will appear here'}</Text><View style={styles.progress}>{steps.map((step, index) => <View key={step} style={styles.step}><View style={[styles.dot, index <= activeIndex && styles.dotActive]} />{index < steps.length - 1 && <View style={[styles.line, index < activeIndex && styles.lineActive]} />}<Text style={[styles.stepText, index <= activeIndex && styles.stepTextActive]}>{labels[step]}</Text></View>)}</View></View>
    {canCancel && <View style={styles.cancelCard}><View style={styles.cancelCopy}><Text style={styles.cancelTitle}>{order.status === 'PREPARING' ? 'Cooking has started' : 'Need to cancel?'}</Text><Text style={styles.cancelHint}>{cancelHint}</Text></View><Pressable disabled={cancelling} onPress={requestCancellation} style={[styles.cancelButton, cancelling && styles.disabled]}><Text style={styles.cancelButtonText}>{cancelling ? 'Cancelling…' : 'Cancel order'}</Text></Pressable></View>}
    {order.status === 'DELIVERED' && <><Pressable disabled={reordering} onPress={() => void reorder()} style={styles.review}><Text style={styles.reviewText}>{reordering ? 'Checking current menu…' : 'Reorder this meal'}</Text></Pressable><Pressable onPress={() => router.push(`/review?orderId=${encodeURIComponent(order.id)}`)} style={styles.secondary}><Text style={styles.secondaryText}>Rate this order</Text></Pressable></>}
    <Text style={styles.section}>Your order</Text><View style={styles.card}>{order.items.map((item) => <View key={item.id} style={styles.row}><Text style={styles.item}>{item.quantity} × {item.name}</Text><Text style={styles.price}>₹{Math.round(item.lineTotalMinor / 100)}</Text></View>)}<View style={styles.divider} /><View style={styles.row}><Text style={styles.totalLabel}>Total paid · {order.paymentMethod}</Text><Text style={styles.total}>₹{Math.round(order.totals.finalTotalMinor / 100)}</Text></View></View>
    <Text style={styles.section}>Delivering to</Text><View style={styles.card}><Text style={styles.addressName}>{order.deliveryAddress.recipientName}</Text><Text style={styles.address}>{order.deliveryAddress.addressLine1}, {order.deliveryAddress.city}, {order.deliveryAddress.state} {order.deliveryAddress.postalCode}</Text></View>
    <Text style={styles.section}>Delivery route</Text>
    <View style={styles.card}>
      <View style={styles.routeStop}><View style={styles.pickupDot} /><View style={styles.routeStopCopy}><Text style={styles.routeStopLabel}>PICKUP</Text><Text style={styles.routeStopText}>{order.merchant.name}</Text><Text style={styles.routeAddress}>{[order.merchant.pickupAddress?.addressLine1, order.merchant.pickupAddress?.locality, order.merchant.pickupAddress?.city].filter(Boolean).join(', ') || order.merchant.area || 'Restaurant location'}</Text></View></View>
      <View style={styles.routeConnector} />
      <View style={styles.routeStop}><View style={styles.dropDot} /><View style={styles.routeStopCopy}><Text style={styles.routeStopLabel}>DELIVERY</Text><Text style={styles.routeStopText}>{order.deliveryAddress.recipientName}</Text><Text style={styles.routeAddress}>{[order.deliveryAddress.addressLine1, order.deliveryAddress.addressLine2, order.deliveryAddress.city, order.deliveryAddress.state, order.deliveryAddress.postalCode].filter(Boolean).join(', ')}</Text></View></View>
      {location?.latitude != null && location.longitude != null ? <View style={styles.liveLocation}><Text style={styles.locationTitle}>{location.freshness === 'LIVE' ? 'Courier location · live' : 'Last courier location'}</Text><Text style={styles.locationCopy}>{location.recordedAt ? `Updated ${new Date(location.recordedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Location received'}</Text></View> : <Text style={styles.locationCopy}>Courier GPS appears here after pickup and while location sharing is active.</Text>}
      <Pressable onPress={() => void openDeliveryRoute()} style={styles.routeButton}><Text style={styles.routeButtonText}>{location?.latitude != null ? 'Open route from courier to you' : 'Open pickup-to-delivery route'}</Text></Pressable>
    </View>
    <Text style={styles.section}>Order timeline</Text>
    <View style={styles.card}>{(order.timeline?.length ? order.timeline : [{ eventType: 'ORDER_PLACED', fromStatus: null, status: order.status, timestamp: order.placedAt ?? order.createdAt ?? '' }]).map((event, index) => <View key={`${event.eventType}-${event.timestamp}-${index}`} style={styles.eventRow}><View style={styles.eventDot} /><View style={styles.eventCopy}><Text style={styles.eventTitle}>{eventLabels[event.eventType] ?? labels[event.status] ?? event.status.replaceAll('_', ' ')}</Text><Text style={styles.eventTime}>{event.timestamp ? new Date(event.timestamp).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : 'Time unavailable'}</Text></View></View>)}</View>
    {message ? <Text style={styles.error}>{message}</Text> : null}
  </ScrollView></View>;
}

const styles = StyleSheet.create({ screen: { backgroundColor: '#F5F2EA', flex: 1 }, content: { padding: 22, paddingBottom: 48 }, center: { alignItems: 'center', backgroundColor: '#F5F2EA', flex: 1, justifyContent: 'center', padding: 24 }, back: { color: '#123D32', fontWeight: '800', marginBottom: 30 }, eyebrow: { color: '#E85D3F', fontSize: 11, fontWeight: '800', letterSpacing: 1.8 }, title: { color: '#17211C', fontSize: 36, fontWeight: '800', marginTop: 8 }, hero: { backgroundColor: '#123D32', borderRadius: 20, marginTop: 22, padding: 18 }, heroTitle: { color: '#FFFDF8', fontSize: 18, fontWeight: '800' }, heroEta: { color: '#D8F0E2', fontSize: 12, marginTop: 5 }, progress: { marginTop: 26 }, step: { minHeight: 37, paddingLeft: 1, position: 'relative' }, dot: { backgroundColor: '#7BAF95', borderColor: '#123D32', borderRadius: 9, borderWidth: 3, height: 14, width: 14, zIndex: 2 }, dotActive: { backgroundColor: '#F6B34A', borderColor: '#FFFDF8' }, line: { backgroundColor: '#4E886D', height: 29, left: 6, position: 'absolute', top: 11, width: 2 }, lineActive: { backgroundColor: '#F6B34A' }, stepText: { color: '#A9CEB9', fontSize: 12, left: 27, position: 'absolute', top: -1 }, stepTextActive: { color: '#FFFDF8', fontWeight: '700' }, cancelCard: { alignItems: 'center', backgroundColor: '#FFF4EE', borderColor: '#F2C9BA', borderRadius: 16, borderWidth: 1, flexDirection: 'row', gap: 12, marginTop: 14, padding: 14 }, cancelCopy: { flex: 1 }, cancelTitle: { color: '#8B3E2D', fontSize: 13, fontWeight: '800' }, cancelHint: { color: '#A8604C', fontSize: 11, lineHeight: 16, marginTop: 4 }, cancelButton: { borderColor: '#E85D3F', borderRadius: 10, borderWidth: 1, paddingHorizontal: 11, paddingVertical: 9 }, cancelButtonText: { color: '#E85D3F', fontSize: 11, fontWeight: '800' }, disabled: { opacity: 0.55 }, review: { backgroundColor: '#E85D3F', borderRadius: 12, marginTop: 16, padding: 14 }, reviewText: { color: '#FFFDF8', fontWeight: '800', textAlign: 'center' }, secondary: { borderColor: '#E85D3F', borderRadius: 12, borderWidth: 1, marginTop: 10, padding: 13 }, secondaryText: { color: '#E85D3F', fontWeight: '800', textAlign: 'center' }, section: { color: '#17211C', fontSize: 20, fontWeight: '800', marginTop: 26 }, card: { backgroundColor: '#FFFDF8', borderColor: '#E2E1D6', borderRadius: 16, borderWidth: 1, marginTop: 11, padding: 16 }, row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 7 }, item: { color: '#17211C', flex: 1, fontSize: 14 }, price: { color: '#17211C', fontWeight: '700' }, divider: { backgroundColor: '#E2E1D6', height: 1, marginVertical: 9 }, totalLabel: { color: '#17211C', flex: 1, fontWeight: '700' }, total: { color: '#E85D3F', fontSize: 17, fontWeight: '800' }, addressName: { color: '#17211C', fontWeight: '800' }, address: { color: '#64716A', lineHeight: 20, marginTop: 6 }, location: { backgroundColor: '#DDEBCB', borderRadius: 14, marginTop: 18, padding: 15 }, locationTitle: { color: '#123D32', fontWeight: '800' }, locationCopy: { color: '#46715A', fontSize: 12, marginTop: 6 }, routeStop: { alignItems: 'flex-start', flexDirection: 'row', gap: 10 }, pickupDot: { backgroundColor: '#E85D3F', borderRadius: 6, height: 12, marginTop: 3, width: 12 }, dropDot: { backgroundColor: '#123D32', borderRadius: 6, height: 12, marginTop: 3, width: 12 }, routeStopCopy: { flex: 1 }, routeStopLabel: { color: '#68766E', fontSize: 9, fontWeight: '900', letterSpacing: 1 }, routeStopText: { color: '#17211C', fontSize: 13, fontWeight: '800', marginTop: 3 }, routeAddress: { color: '#64716A', fontSize: 11, lineHeight: 16, marginTop: 3 }, routeConnector: { backgroundColor: '#C8D5C9', height: 17, marginLeft: 5, width: 2 }, liveLocation: { backgroundColor: '#EAF2D8', borderRadius: 11, marginTop: 13, padding: 11 }, routeButton: { alignItems: 'center', backgroundColor: '#123D32', borderRadius: 11, marginTop: 13, padding: 13 }, routeButtonText: { color: '#C9EE62', fontSize: 12, fontWeight: '900' }, eventRow: { alignItems: 'flex-start', flexDirection: 'row', gap: 9, paddingVertical: 6 }, eventDot: { backgroundColor: '#E85D3F', borderRadius: 4, height: 8, marginTop: 4, width: 8 }, eventCopy: { flex: 1 }, eventTitle: { color: '#17211C', fontSize: 12, fontWeight: '800' }, eventTime: { color: '#64716A', fontSize: 10, marginTop: 3 }, error: { color: '#B4432F', textAlign: 'center' }, button: { backgroundColor: '#E85D3F', borderRadius: 12, marginTop: 20, paddingHorizontal: 28, paddingVertical: 13 }, buttonText: { color: '#FFFDF8', fontWeight: '800' } });
