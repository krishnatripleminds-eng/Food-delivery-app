import { router, usePathname } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows } from '../theme';

export function BottomNav({ translateY }: { translateY?: Animated.Value }) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const items = [['/', 'home-variant-outline', 'Home'], ['/search', 'magnify', 'Search'], ['/orders', 'clipboard-text-outline', 'Orders']] as const;
  const motion = translateY ? { transform: [{ translateY }] } : undefined;
  return <Animated.View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 10) }, motion]}>{items.map(([href, icon, label]) => { const active = pathname === href || (href !== '/' && pathname.startsWith(href)); return <Pressable key={href} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => router.replace(href as '/')} style={[styles.item, active && styles.itemActive]}><MaterialCommunityIcons name={icon} size={22} color={active ? colors.green : '#B8C9C0'} /><Text style={[styles.label, active && styles.active]}>{label}</Text></Pressable>; })}</Animated.View>;
}
const styles = StyleSheet.create({ nav: { ...shadows.floating, backgroundColor: colors.green, borderRadius: radii.xl, bottom: 0, flexDirection: 'row', height: 90, justifyContent: 'space-around', left: 0, paddingHorizontal: 8, paddingTop: 8, position: 'absolute', right: 0, zIndex: 20 }, item: { alignItems: 'center', borderRadius: radii.lg, flex: 1, minHeight: 62, justifyContent: 'center', paddingVertical: 7 }, itemActive: { backgroundColor: colors.yellow }, icon: { color: '#B8C9C0', fontSize: 20, lineHeight: 23 }, label: { color: '#B8C9C0', fontSize: 10, fontWeight: '700', marginTop: 2 }, active: { color: colors.green, fontWeight: '900' } });
