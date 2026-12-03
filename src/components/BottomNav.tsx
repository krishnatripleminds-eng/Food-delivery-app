import { router, usePathname } from 'expo-router';
import { useRef } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii } from '../theme';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
function NavPressable({ children, onPress, style, ...rest }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const pressIn = () => Animated.spring(scale, { toValue: 0.94, friction: 7, tension: 260, useNativeDriver: true }).start();
  const pressOut = () => Animated.spring(scale, { toValue: 1, friction: 7, tension: 220, useNativeDriver: true }).start();
  return <AnimatedPressable {...rest} onPress={onPress} onPressIn={pressIn} onPressOut={pressOut} style={[style, { transform: [{ scale }] }]}>{children}</AnimatedPressable>;
}

export function BottomNav({ translateY }: { translateY?: Animated.Value }) {
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const items = [['/', 'home-variant-outline', 'Home'], ['/search', 'magnify', 'Search'], ['/orders', 'receipt-text-outline', 'Orders'], ['/account', 'account-circle-outline', 'Account']] as const;
  const motion = translateY ? { transform: [{ translateY }] } : undefined;
  return <Animated.View style={[styles.nav, { paddingBottom: Math.max(insets.bottom, 8) }, motion]}>{items.map(([href, icon, label]) => { const active = pathname === href || (href !== '/' && pathname.startsWith(href)); return <NavPressable key={href} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => router.replace(href as never)} style={[styles.item, active && styles.itemActive]}><MaterialCommunityIcons name={icon} size={21} color={active ? colors.green : colors.muted} /><Text style={[styles.label, active && styles.active]}>{label}</Text></NavPressable>; })}</Animated.View>;
}
const styles = StyleSheet.create({ nav: { backgroundColor: colors.surface, borderColor: colors.border, borderTopWidth: 1, bottom: 0, flexDirection: 'row', minHeight: 72, justifyContent: 'space-around', left: 0, paddingHorizontal: 10, paddingTop: 6, position: 'absolute', right: 0, zIndex: 20 }, item: { alignItems: 'center', borderRadius: radii.sm, flex: 1, minHeight: 50, justifyContent: 'center', marginHorizontal: 2, paddingVertical: 5 }, itemActive: { backgroundColor: colors.surfaceMuted }, itemPressed: { opacity: 0.72 }, label: { color: colors.muted, fontSize: 10, fontWeight: '500', marginTop: 3 }, active: { color: colors.green, fontWeight: '600' } });
