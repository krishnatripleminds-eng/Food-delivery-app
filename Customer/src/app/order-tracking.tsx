import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors, radii, shadows, spacing } from '../theme';

const steps = [
  { icon: 'check-circle', title: 'Order confirmed', copy: 'Restaurant has received your order', done: true },
  { icon: 'silverware-fork-knife', title: 'Preparing your food', copy: 'Your meal is being freshly prepared', done: true },
  { icon: 'moped', title: 'Out for delivery', copy: 'A delivery partner is on the way', done: false },
  { icon: 'home-outline', title: 'Arriving soon', copy: 'Your order will reach you shortly', done: false },
] as const;

export default function OrderTrackingScreen() {
  const { orderNumber, restaurant, placedAt, itemCount } = useLocalSearchParams<{ orderNumber?: string; restaurant?: string; placedAt?: string; itemCount?: string }>();
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => { const animation = Animated.loop(Animated.sequence([Animated.timing(pulse, { toValue: 1.08, duration: 700, useNativeDriver: true }), Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true })])); animation.start(); return () => animation.stop(); }, [pulse]);
  const restaurantName = (restaurant ?? 'your restaurant').replaceAll('-', ' ');
  const placedLabel = placedAt ? new Date(placedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : 'Just now';
  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topLine}>
          <Pressable onPress={() => router.back()} style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
            <MaterialCommunityIcons name="arrow-left" size={21} color="#123D32" />
            <Text style={styles.backText}>Order details</Text>
          </Pressable>
          <Pressable onPress={() => router.push('/help')} style={({ pressed }) => [styles.helpButton, pressed && styles.pressed]} accessibilityLabel="Get help">
            <MaterialCommunityIcons name="help-circle-outline" size={21} color="#123D32" />
          </Pressable>
        </View>
        <View style={styles.statusHeader}>
          <View>
            <Text style={styles.eyebrow}>ORDER {orderNumber || 'MLR-DEMO'}</Text>
            <Text style={styles.title}>Your order is on the way</Text>
            <Text style={styles.subtitle}>Arriving in 18–25 minutes</Text>
          </View>
          <View style={styles.statusIcon}><MaterialCommunityIcons name="moped-electric" size={30} color="#123D32" /></View>
        </View>
        <View style={styles.mapCard}>
          <View style={styles.mapGrid} />
          <View style={styles.routeLine} />
          <View style={[styles.mapPin, styles.restaurantPin]}><MaterialCommunityIcons name="silverware-fork-knife" size={17} color="#FFFDF8" /></View>
          <View style={[styles.mapPin, styles.homePin]}><MaterialCommunityIcons name="home-variant" size={17} color="#123D32" /></View>
          <View style={styles.mapLabel}><MaterialCommunityIcons name="map-marker-outline" size={15} color="#123D32" /><Text style={styles.mapLabelText}>Live delivery preview</Text></View>
        </View>
        <View style={styles.riderCard}>
          <View style={styles.riderAvatar}><Text style={styles.riderInitial}>A</Text></View>
          <View style={styles.riderCopy}><Text style={styles.riderLabel}>Delivery partner</Text><Text style={styles.riderName}>Aarav is bringing your order</Text><Text style={styles.riderMeta}>{restaurantName} · Mealora delivery</Text></View>
          <Pressable onPress={() => router.push('/help')} style={({ pressed }) => [styles.callButton, pressed && styles.pressed]} accessibilityLabel="Contact delivery support"><MaterialCommunityIcons name="phone-outline" size={19} color="#123D32" /></Pressable>
        </View>
        <View style={styles.orderMetaCard}>
          <View style={styles.metaItem}><Text style={styles.metaLabel}>Placed at</Text><Text style={styles.metaValue}>{placedLabel}</Text></View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}><Text style={styles.metaLabel}>Items</Text><Text style={styles.metaValue}>{itemCount ?? '1'}</Text></View>
          <View style={styles.metaDivider} />
          <View style={styles.metaItem}><Text style={styles.metaLabel}>ETA</Text><Text style={styles.metaValue}>18–25 min</Text></View>
        </View>
        <View style={styles.timelineCard}>
          <Text style={styles.sectionTitle}>Delivery updates</Text>
          {steps.map((step, index) => <View key={step.title} style={styles.stepRow}><View style={styles.stepRail}><Animated.View style={[styles.stepDot, step.done && styles.stepDone, index === 2 && styles.stepCurrent, index === 2 && { transform: [{ scale: pulse }] }]}><MaterialCommunityIcons name={step.icon} size={15} color={step.done ? '#FFFDF8' : '#8EA197'} /></Animated.View>{index < steps.length - 1 && <View style={[styles.stepLine, step.done && styles.stepLineDone]} />}</View><View style={styles.stepCopy}><Text style={[styles.stepTitle, step.done && styles.stepTitleDone, index === 2 && styles.stepTitleCurrent]}>{step.title}</Text><Text style={styles.stepText}>{step.copy}</Text></View></View>)}
        </View>
        <View style={styles.infoCard}><MaterialCommunityIcons name="bell-check-outline" size={21} color="#123D32" /><View style={styles.infoCopy}><Text style={styles.infoTitle}>We’ll notify you at every step</Text><Text style={styles.infoText}>This is a live tracking preview. Order updates will appear here when the delivery service is connected.</Text></View></View>
        <Pressable onPress={() => router.push('/help')} style={({ pressed }) => [styles.support, pressed && styles.pressed]}><MaterialCommunityIcons name="message-question-outline" size={19} color="#B74732" /><Text style={styles.supportText}>Need help with this order?</Text><MaterialCommunityIcons name="chevron-right" size={20} color="#B74732" /></Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: colors.canvas, flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 44, paddingTop: 48 },
  topLine: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginBottom: 25 },
  back: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  backText: { color: colors.green, fontSize: 14, fontWeight: '600' },
  helpButton: { alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, height: 40, justifyContent: 'center', width: 40 },
  statusHeader: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' },
  eyebrow: { color: '#B74732', fontSize: 10, fontWeight: '600' },
  title: { color: '#14231D', fontSize: 28, fontWeight: '600', lineHeight: 34, marginTop: 7, maxWidth: 260 },
  subtitle: { color: '#68766E', fontSize: 14, marginTop: 6 },
  statusIcon: { alignItems: 'center', backgroundColor: '#C9EE62', borderRadius: 31, height: 62, justifyContent: 'center', width: 62 },
  mapCard: { backgroundColor: '#DDEBCB', borderRadius: 22, height: 190, marginTop: 22, overflow: 'hidden', position: 'relative' },
  mapGrid: { backgroundColor: '#EAF2D8', borderColor: '#C8DAB8', borderWidth: 10, height: 100, left: -25, position: 'absolute', right: -25, top: 46, transform: [{ rotate: '-12deg' }] },
  routeLine: { borderColor: '#B74732', borderStyle: 'dashed', borderWidth: 2, borderRadius: 40, height: 95, left: 80, position: 'absolute', top: 42, transform: [{ rotate: '28deg' }], width: 135 },
  mapPin: { alignItems: 'center', borderColor: '#FFFDF8', borderRadius: 20, borderWidth: 3, height: 38, justifyContent: 'center', position: 'absolute', width: 38 },
  restaurantPin: { backgroundColor: '#123D32', left: 48, top: 58 },
  homePin: { backgroundColor: '#C9EE62', bottom: 33, right: 52 },
  mapLabel: { alignItems: 'center', backgroundColor: '#FFFDF8', borderRadius: 13, flexDirection: 'row', left: 14, paddingHorizontal: 9, paddingVertical: 7, position: 'absolute', top: 14 },
  mapLabelText: { color: '#123D32', fontSize: 10, fontWeight: '600', marginLeft: 4 },
  riderCard: { ...shadows.card, alignItems: 'center', backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.lg, borderWidth: 1, flexDirection: 'row', marginTop: 13, padding: 13 },
  riderAvatar: { alignItems: 'center', backgroundColor: '#F4C7B7', borderRadius: 25, height: 50, justifyContent: 'center', width: 50 },
  riderInitial: { color: '#123D32', fontSize: 20, fontWeight: '600' },
  riderCopy: { flex: 1, marginLeft: 11 },
  riderLabel: { color: '#68766E', fontSize: 10 },
  riderName: { color: '#14231D', fontSize: 13, fontWeight: '600', marginTop: 3 },
  riderMeta: { color: '#68766E', fontSize: 10, marginTop: 3, textTransform: 'capitalize' },
  callButton: { alignItems: 'center', backgroundColor: '#DDEBCB', borderRadius: 20, height: 40, justifyContent: 'center', width: 40 },
  orderMetaCard: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 17, borderWidth: 1, flexDirection: 'row', justifyContent: 'space-around', marginTop: 12, paddingVertical: 13 },
  metaItem: { alignItems: 'center', flex: 1 },
  metaLabel: { color: '#89948D', fontSize: 10 },
  metaValue: { color: '#123D32', fontSize: 12, fontWeight: '600', marginTop: 4 },
  metaDivider: { backgroundColor: '#E5DED2', height: 30, width: 1 },
  timelineCard: { backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 20, borderWidth: 1, marginTop: 14, padding: 16 },
  sectionTitle: { color: '#14231D', fontSize: 17, fontWeight: '600', marginBottom: 13 },
  stepRow: { flexDirection: 'row', minHeight: 55 },
  stepRail: { alignItems: 'center', width: 28 },
  stepDot: { alignItems: 'center', backgroundColor: '#EEF1EC', borderRadius: 16, height: 30, justifyContent: 'center', width: 30 },
  stepDone: { backgroundColor: '#2F805B' },
  stepCurrent: { backgroundColor: '#C9EE62', borderColor: '#B74732', borderWidth: 2 },
  stepLine: { backgroundColor: '#D6DED7', flex: 1, width: 2 },
  stepLineDone: { backgroundColor: '#2F805B' },
  stepCopy: { flex: 1, marginLeft: 11, paddingBottom: 11 },
  stepTitle: { color: '#68766E', fontSize: 13, fontWeight: '600' },
  stepTitleDone: { color: '#14231D' },
  stepTitleCurrent: { color: '#B74732' },
  stepText: { color: '#89948D', fontSize: 11, marginTop: 3 },
  infoCard: { alignItems: 'flex-start', backgroundColor: '#DDEBCB', borderRadius: 17, flexDirection: 'row', marginTop: 14, padding: 14 },
  infoCopy: { flex: 1, marginLeft: 9 },
  infoTitle: { color: '#123D32', fontSize: 13, fontWeight: '600' },
  infoText: { color: '#476A53', fontSize: 11, lineHeight: 16, marginTop: 3 },
  support: { alignItems: 'center', borderColor: '#B74732', borderRadius: 14, borderWidth: 1, flexDirection: 'row', marginTop: 14, padding: 14 },
  supportText: { color: '#B74732', flex: 1, fontSize: 12, fontWeight: '600', marginLeft: 8 },
  pressed: { opacity: 0.72 },
});
