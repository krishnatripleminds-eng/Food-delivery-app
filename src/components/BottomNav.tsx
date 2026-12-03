import { router, usePathname } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii } from '../theme';

export function BottomNav({ translateY }: { translateY?: Animated.Value }) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const items = [['/', 'home-variant-outline', 'Home'], ['/search', 'magnify', 'Search'], ['/orders', 'clipboard-text-outline', 'Orders']] as const;
  const motion = translateY ? { transform: [{ translateY }] } : undefined;
  return <Animated.View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 10) }, motion]}>{items.map(([href, icon, label]) => { const active = pathname === href || (href !== '/' && pathname.startsWith(href)); return <Pressable key={href} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => router.replace(href as '/')} style={({ pressed }) => [styles.item, active && styles.itemActive, pressed && styles.itemPressed]}><MaterialCommunityIcons name={icon} size={21} color={active ? colors.green : colors.muted} /><Text style={[styles.label, active && styles.active]}>{label}</Text></Pressable>; })}</Animated.View>;
}
const styles = StyleSheet.create({ nav: { backgroundColor: colors.surface, borderColor: colors.border, borderTopWidth: 1, bottom: 0, flexDirection: 'row', minHeight: 78, justifyContent: 'space-around', left: 0, paddingHorizontal: 12, paddingTop: 8, position: 'absolute', right: 0, zIndex: 20 }, item: { alignItems: 'center', borderRadius: radii.sm, flex: 1, minHeight: 54, justifyContent: 'center', paddingVertical: 6 }, itemActive: { backgroundColor: colors.greenSoft }, itemPressed: { opacity: 0.72 }, label: { color: colors.muted, fontSize: 11, fontWeight: '500', marginTop: 3 }, active: { color: colors.green, fontWeight: '600' } });
