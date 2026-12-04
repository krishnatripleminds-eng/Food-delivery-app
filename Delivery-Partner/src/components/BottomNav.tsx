import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const items = [
  { key: 'home', label: 'Home', icon: 'view-dashboard-outline', route: '/' },
  { key: 'earnings', label: 'Earnings', icon: 'wallet-outline', route: '/earnings' },
  { key: 'history', label: 'History', icon: 'clipboard-text-clock-outline', route: '/history' },
  { key: 'profile', label: 'Profile', icon: 'account-circle-outline', route: '/profile' },
] as const;

export function BottomNav({ active }: { active: typeof items[number]['key'] }) {
  return <View style={styles.bar}>{items.map((item) => {
    const selected = item.key === active;
    return <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => router.replace(item.route)} style={styles.item}>
      <MaterialCommunityIcons name={item.icon} size={21} color={selected ? '#C9EE62' : '#C5D3CB'} />
      <Text style={[styles.label, selected && styles.labelSelected]}>{item.label}</Text>
    </Pressable>;
  })}</View>;
}

export const palette = { bg: '#F5F2EA', surface: '#FFFDF8', ink: '#17211C', green: '#123D32', lime: '#C9EE62', muted: '#6D786F', line: '#E2E1D6', coral: '#E85D3F', danger: '#B4432F' };
const styles = StyleSheet.create({ bar: { backgroundColor: palette.green, borderTopLeftRadius: 20, borderTopRightRadius: 20, flexDirection: 'row', justifyContent: 'space-around', paddingBottom: 18, paddingHorizontal: 8, paddingTop: 12 }, item: { alignItems: 'center', minWidth: 68, paddingVertical: 2 }, label: { color: '#C5D3CB', fontSize: 10, fontWeight: '700', marginTop: 4 }, labelSelected: { color: palette.lime } });
