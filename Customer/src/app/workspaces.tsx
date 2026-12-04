import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAuth } from '../state/auth';

const roles = [
  { key: '/partner', icon: 'storefront-outline', title: 'Restaurant Partner', copy: 'Manage restaurants, menus, orders and preparation.' },
  { key: '/delivery', icon: 'moped-outline', title: 'Delivery Partner', copy: 'Accept rides, pick up orders and update delivery status.' },
  { key: '/admin', icon: 'view-dashboard-outline', title: 'Mealora Admin', copy: 'Monitor platform orders, finance and delivery operations.' },
];

export default function WorkspacesScreen() {
  const auth = useAuth();
  return <View style={styles.screen}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.content}><Text style={styles.eyebrow}>Mealora workspaces</Text><Text style={styles.title}>Choose your workspace</Text><Text style={styles.subtitle}>The same Mealora operations, now available in dedicated mobile experiences</Text>{!auth.user && <View style={styles.notice}><Text style={styles.noticeTitle}>Guest preview</Text><Text style={styles.noticeCopy}>Sign in is not required to browse the customer app. Role data and actions become available when the matching account is connected.</Text></View>}{roles.map((role) => <Pressable key={role.key} onPress={() => router.push(role.key as never)} style={styles.card}><View style={styles.icon}><MaterialCommunityIcons name={role.icon as keyof typeof MaterialCommunityIcons.glyphMap} size={22} color="#123D32" /></View><View style={styles.cardCopy}><Text style={styles.cardTitle}>{role.title}</Text><Text style={styles.cardSub}>{role.copy}</Text></View><MaterialCommunityIcons name="chevron-right" size={24} color="#B74732" /></Pressable>)}<Pressable onPress={() => router.replace('/')} style={styles.customer}><Text style={styles.customerText}>Back to customer app</Text></Pressable></ScrollView></View>;
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#F7F4EE' }, content: { padding: 22, paddingTop: 58, paddingBottom: 40 }, eyebrow: { color: '#B74732', fontSize: 11, fontWeight: '600' }, title: { color: '#1F2A25', fontSize: 32, fontWeight: '600', marginTop: 12 }, subtitle: { color: '#68766E', fontSize: 15, lineHeight: 22, marginTop: 8 }, notice: { backgroundColor: '#FFF4EC', borderRadius: 16, marginTop: 22, padding: 16 }, noticeTitle: { color: '#B74732', fontSize: 14, fontWeight: '600' }, noticeCopy: { color: '#7D6A63', fontSize: 12, lineHeight: 18, marginTop: 5 }, card: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#E5DED2', borderRadius: 18, borderWidth: 1, flexDirection: 'row', marginTop: 14, padding: 16 }, icon: { alignItems: 'center', backgroundColor: '#DDEBCB', borderRadius: 14, height: 48, justifyContent: 'center', width: 48 }, iconText: { color: '#123D32', fontSize: 22, fontWeight: '600' }, cardCopy: { flex: 1, marginLeft: 14 }, cardTitle: { color: '#1F2A25', fontSize: 16, fontWeight: '600' }, cardSub: { color: '#68766E', fontSize: 12, lineHeight: 17, marginTop: 4 }, arrow: { color: '#B74732', fontSize: 30 }, customer: { borderColor: '#123D32', borderRadius: 13, borderWidth: 1, marginTop: 28, padding: 14 }, customerText: { color: '#123D32', fontWeight: '600', textAlign: 'center' } });


