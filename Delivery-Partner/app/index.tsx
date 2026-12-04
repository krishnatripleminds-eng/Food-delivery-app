import AsyncStorage from '@react-native-async-storage/async-storage';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { BottomNav, palette as c } from '../src/components/BottomNav';
import { PRESENCE_KEY } from '../src/components/PresenceHeartbeat';
import { deliveryApi, type DeliveryAssignment, type DeliveryProfile } from '../src/services/api';
import { useAuth } from '../src/state/auth';

export default function HomeScreen() {
  const auth = useAuth();
  const [active, setActive] = useState<DeliveryAssignment | null>(null);
  const [requests, setRequests] = useState<DeliveryAssignment[]>([]);
  const [profile, setProfile] = useState<DeliveryProfile | null>(null);
  const [online, setOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const onboardingChecked = useRef(false);

  const load = useCallback(async (pull = false) => {
    const token = await auth.token();
    if (!token) { router.replace('/login'); return; }
    pull ? setRefreshing(true) : setLoading(true);
    try {
      if (!onboardingChecked.current) {
        await deliveryApi.register(token);
        const onboarding = await deliveryApi.onboarding(token);
        if (onboarding.application?.approvalStatus !== 'APPROVED') { router.replace('/onboarding'); return; }
        onboardingChecked.current = true;
      }
      const [p, current, offers] = await Promise.all([deliveryApi.profile(token), deliveryApi.active(token), deliveryApi.requests(token)]);
      setProfile(p); setOnline(p.isOnline); setActive(current); setRequests(offers); setMessage('');
      await AsyncStorage.setItem(PRESENCE_KEY, String(p.isOnline));
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Delivery jobs could not be loaded.'); }
    finally { setLoading(false); setRefreshing(false); }
  }, [auth]);
  useEffect(() => { if (!auth.loading) void load(); }, [auth.loading, load]);
  useEffect(() => {
    if (!online || !auth.user) return;
    const timer = setInterval(() => void load(true), 30_000);
    return () => clearInterval(timer);
  }, [auth.user, load, online]);

  const toggleOnline = async () => {
    const token = await auth.token(); if (!token || busy) return;
    const next = !online; setBusy(true); setMessage('');
    try {
      await deliveryApi.availability(token, next);
      await AsyncStorage.setItem(PRESENCE_KEY, String(next));
      setOnline(next);
      if (next) await load(true); else setRequests([]);
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Availability could not be updated.'); }
    finally { setBusy(false); }
  };

  if (auth.loading || loading) return <View style={styles.center}><ActivityIndicator color={c.coral} /></View>;
  const approved = profile?.approvalStatus === 'APPROVED';
  return <View style={styles.screen}><StatusBar style="dark" /><ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void load(true)} tintColor={c.coral} />} contentContainerStyle={styles.content}>
    <View style={styles.header}><View style={styles.greeting}><Text style={styles.eyebrow}>MEALORA PARTNER</Text><Text style={styles.title}>Good {greeting()}, {profile?.displayName?.split(' ')[0] || 'there'}.</Text><Text style={styles.subtitle}>{profile?.city ? `${profile.city} · ` : ''}{profile?.vehicleType ?? 'Your delivery shift'}</Text></View><Pressable accessibilityLabel="Notifications" onPress={() => router.push('/notifications')} style={styles.iconButton}><MaterialCommunityIcons name="bell-outline" size={23} color={c.green} /></Pressable></View>

    <View style={[styles.presence, online ? styles.presenceOn : styles.presenceOff]}><View style={styles.presenceCopy}><View style={styles.presenceTitleRow}><View style={[styles.dot, online && styles.dotOn]} /><Text style={styles.presenceTitle}>{online ? 'You’re online' : 'You’re offline'}</Text></View><Text style={styles.presenceText}>{online ? 'New delivery offers are coming from the shared Mealora system.' : 'Go online when you’re ready to receive nearby delivery offers.'}</Text></View><Pressable disabled={busy || !approved} onPress={() => void toggleOnline()} style={[styles.toggle, online && styles.toggleOn, (!approved || busy) && styles.dim]}><Text style={[styles.toggleText, online && styles.toggleTextOn]}>{busy ? '…' : online ? 'Go offline' : 'Go online'}</Text></Pressable></View>

    {!approved && <View style={styles.notice}><MaterialCommunityIcons name="information-outline" size={19} color={c.coral} /><Text style={styles.noticeText}>Your partner application is {profile?.approvalStatus?.toLowerCase() ?? 'not submitted'}. You can start receiving work after approval.</Text></View>}

    <View style={styles.quickGrid}><QuickStat icon="bike-fast" label="Active delivery" value={active ? '1' : '0'} /><QuickStat icon="package-variant-closed" label="Available offers" value={online ? String(requests.length) : '—'} /></View>

    {active ? <><View style={styles.sectionRow}><Text style={styles.section}>Your current delivery</Text><Text style={styles.live}>IN PROGRESS</Text></View><AssignmentCard assignment={active} onPress={() => router.push({ pathname: '/assignment/[id]', params: { id: active.id } })} /></> : <View style={styles.activeEmpty}><View style={styles.activeIcon}><MaterialCommunityIcons name="map-marker-path" size={25} color={c.green} /></View><View style={styles.emptyCopy}><Text style={styles.emptyTitle}>No active delivery</Text><Text style={styles.emptyText}>Accept an offer and your pickup, drop-off, and delivery steps will appear here.</Text></View></View>}

    <View style={styles.sectionRow}><Text style={styles.section}>Nearby delivery offers</Text><Text style={styles.count}>{online ? requests.length : 'OFFLINE'}</Text></View>
    {!online ? <View style={styles.empty}><Text style={styles.emptyTitle}>Go online to see offers</Text><Text style={styles.emptyText}>Offers update from the same delivery service used by Mealora restaurants.</Text></View> : requests.length ? requests.map((item) => <AssignmentCard key={item.id} assignment={item} onPress={() => router.push({ pathname: '/assignment/[id]', params: { id: item.id } })} />) : <View style={styles.empty}><Text style={styles.emptyTitle}>No offers just now</Text><Text style={styles.emptyText}>Stay online. New restaurant orders will show here as soon as they are released for delivery.</Text></View>}

    <View style={styles.sectionRow}><Text style={styles.section}>Your work</Text></View><View style={styles.actionGrid}><ActionTile icon="wallet-outline" title="Daily pay" note="View work & payouts" route="/earnings" /><ActionTile icon="star-outline" title="Ratings" note="Customer feedback" route="/ratings" /><ActionTile icon="clipboard-text-clock-outline" title="Delivery history" note="Past completed jobs" route="/history" /><ActionTile icon="account-outline" title="Partner profile" note="Vehicle & account" route="/profile" /></View>
    {message ? <Text style={styles.error}>{message}</Text> : null}
  </ScrollView><BottomNav active="home" /></View>;
}

function AssignmentCard({ assignment, onPress }: { assignment: DeliveryAssignment; onPress: () => void }) {
  const count = assignment.items.reduce((n, item) => n + item.quantity, 0);
  return <Pressable onPress={onPress} style={styles.jobCard}><View style={styles.jobHead}><View style={styles.jobIcon}><MaterialCommunityIcons name="food-takeout-box-outline" size={21} color={c.green} /></View><View style={styles.jobTitle}><Text style={styles.orderNumber}>ORDER {assignment.orderNumber}</Text><Text style={styles.restaurant}>{assignment.restaurant.name}</Text><Text style={styles.meta}>{assignment.restaurant.area} · {count} items</Text></View><MaterialCommunityIcons name="chevron-right" size={23} color={c.coral} /></View><View style={styles.routeLine}><View style={styles.routeDot} /><View style={styles.routeDivider} /><MaterialCommunityIcons name="map-marker" size={19} color={c.coral} /></View><View style={styles.routeLabels}><View style={styles.routeLabelWrap}><Text style={styles.routeLabel}>PICK UP</Text><Text numberOfLines={1} style={styles.routeName}>{assignment.restaurant.name}</Text></View><View style={[styles.routeLabelWrap, styles.right]}><Text style={styles.routeLabel}>DELIVER TO</Text><Text numberOfLines={1} style={styles.routeName}>{assignment.status === 'AVAILABLE' ? assignment.dropoff.city : assignment.dropoff.recipientName ?? assignment.dropoff.city}</Text></View></View><View style={styles.jobFoot}><View style={styles.eta}><MaterialCommunityIcons name="clock-outline" size={15} color={c.green} /><Text style={styles.etaText}>{assignment.estimatedDeliveryMinutes ? `${assignment.estimatedDeliveryMinutes.min}–${assignment.estimatedDeliveryMinutes.max} min` : 'Ready for pickup'}</Text></View><Text style={styles.jobAction}>{assignment.status === 'AVAILABLE' ? 'View offer' : 'Continue'} ›</Text></View></Pressable>;
}
function QuickStat({ icon, label, value }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; label: string; value: string }) { return <View style={styles.stat}><MaterialCommunityIcons name={icon} size={20} color={c.coral} /><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>; }
function ActionTile({ icon, title, note, route }: { icon: React.ComponentProps<typeof MaterialCommunityIcons>['name']; title: string; note: string; route: '/earnings' | '/ratings' | '/history' | '/profile' }) { return <Pressable onPress={() => router.push(route)} style={styles.actionTile}><MaterialCommunityIcons name={icon} size={21} color={c.green} /><Text style={styles.actionTitle}>{title}</Text><Text style={styles.actionNote}>{note}</Text></Pressable>; }
function greeting() { const hour = new Date().getHours(); return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'; }

const styles = StyleSheet.create({ screen: { backgroundColor: c.bg, flex: 1 }, content: { padding: 20, paddingBottom: 28, paddingTop: 58 }, center: { alignItems: 'center', backgroundColor: c.bg, flex: 1, justifyContent: 'center' }, header: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between' }, greeting: { flex: 1 }, eyebrow: { color: c.coral, fontSize: 10, fontWeight: '900', letterSpacing: 1.7 }, title: { color: c.ink, fontSize: 26, fontWeight: '900', marginTop: 6 }, subtitle: { color: c.muted, fontSize: 12, marginTop: 4 }, iconButton: { alignItems: 'center', backgroundColor: c.surface, borderColor: c.line, borderRadius: 15, borderWidth: 1, height: 47, justifyContent: 'center', width: 47 }, presence: { alignItems: 'center', borderRadius: 17, flexDirection: 'row', justifyContent: 'space-between', marginTop: 20, padding: 15 }, presenceOn: { backgroundColor: '#DDEBCB' }, presenceOff: { backgroundColor: '#E8E9E2' }, presenceCopy: { flex: 1, paddingRight: 8 }, presenceTitleRow: { alignItems: 'center', flexDirection: 'row' }, dot: { backgroundColor: '#929D94', borderRadius: 5, height: 10, width: 10 }, dotOn: { backgroundColor: '#23815E' }, presenceTitle: { color: c.green, fontSize: 14, fontWeight: '900', marginLeft: 7 }, presenceText: { color: '#536B59', fontSize: 11, lineHeight: 16, marginTop: 5 }, toggle: { alignItems: 'center', backgroundColor: c.green, borderRadius: 10, minWidth: 88, paddingHorizontal: 12, paddingVertical: 10 }, toggleOn: { backgroundColor: c.surface, borderColor: c.green, borderWidth: 1 }, toggleText: { color: c.lime, fontSize: 11, fontWeight: '900' }, toggleTextOn: { color: c.green }, dim: { opacity: 0.5 }, notice: { alignItems: 'center', backgroundColor: '#FFF1D6', borderRadius: 13, flexDirection: 'row', marginTop: 12, padding: 12 }, noticeText: { color: '#755533', flex: 1, fontSize: 11, lineHeight: 16, marginLeft: 8 }, quickGrid: { flexDirection: 'row', gap: 11, marginTop: 14 }, stat: { alignItems: 'center', backgroundColor: c.surface, borderColor: c.line, borderRadius: 15, borderWidth: 1, flex: 1, padding: 13 }, statValue: { color: c.ink, fontSize: 21, fontWeight: '900', marginTop: 5 }, statLabel: { color: c.muted, fontSize: 10, marginTop: 2 }, sectionRow: { alignItems: 'center', flexDirection: 'row', justifyContent: 'space-between', marginTop: 25 }, section: { color: c.ink, fontSize: 18, fontWeight: '900' }, live: { color: '#23815E', fontSize: 9, fontWeight: '900', letterSpacing: 1 }, count: { color: c.muted, fontSize: 10, fontWeight: '900' }, jobCard: { backgroundColor: c.surface, borderColor: c.line, borderRadius: 17, borderWidth: 1, marginTop: 11, padding: 14 }, jobHead: { alignItems: 'center', flexDirection: 'row' }, jobIcon: { alignItems: 'center', backgroundColor: '#EAF2D8', borderRadius: 12, height: 40, justifyContent: 'center', width: 40 }, jobTitle: { flex: 1, marginLeft: 10 }, orderNumber: { color: c.coral, fontSize: 9, fontWeight: '900', letterSpacing: 0.7 }, restaurant: { color: c.ink, fontSize: 14, fontWeight: '900', marginTop: 2 }, meta: { color: c.muted, fontSize: 10, marginTop: 3 }, routeLine: { alignItems: 'center', flexDirection: 'row', marginHorizontal: 3, marginTop: 13 }, routeDot: { backgroundColor: c.green, borderRadius: 4, height: 8, width: 8 }, routeDivider: { borderBottomColor: '#D9DED8', borderBottomWidth: 1, flex: 1, marginHorizontal: 7 }, routeLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }, routeLabelWrap: { flex: 1 }, right: { alignItems: 'flex-end' }, routeLabel: { color: c.muted, fontSize: 8, fontWeight: '900', letterSpacing: 1 }, routeName: { color: c.ink, fontSize: 11, fontWeight: '700', marginTop: 3 }, jobFoot: { alignItems: 'center', borderTopColor: '#ECEDE6', borderTopWidth: 1, flexDirection: 'row', justifyContent: 'space-between', marginTop: 12, paddingTop: 10 }, eta: { alignItems: 'center', flexDirection: 'row' }, etaText: { color: c.green, fontSize: 10, fontWeight: '800', marginLeft: 4 }, jobAction: { color: c.coral, fontSize: 11, fontWeight: '900' }, activeEmpty: { alignItems: 'center', backgroundColor: c.surface, borderColor: c.line, borderRadius: 16, borderWidth: 1, flexDirection: 'row', marginTop: 11, padding: 15 }, activeIcon: { alignItems: 'center', backgroundColor: '#EAF2D8', borderRadius: 13, height: 45, justifyContent: 'center', width: 45 }, emptyCopy: { flex: 1, marginLeft: 11 }, emptyTitle: { color: c.ink, fontSize: 14, fontWeight: '900' }, emptyText: { color: c.muted, fontSize: 11, lineHeight: 16, marginTop: 4 }, empty: { backgroundColor: c.surface, borderColor: c.line, borderRadius: 16, borderWidth: 1, marginTop: 11, padding: 16 }, actionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 11 }, actionTile: { backgroundColor: c.surface, borderColor: c.line, borderRadius: 15, borderWidth: 1, minHeight: 105, padding: 13, width: '48%' }, actionTitle: { color: c.ink, fontSize: 12, fontWeight: '900', marginTop: 9 }, actionNote: { color: c.muted, fontSize: 10, marginTop: 3 }, error: { color: c.danger, fontSize: 12, lineHeight: 18, marginTop: 14, textAlign: 'center' } });
