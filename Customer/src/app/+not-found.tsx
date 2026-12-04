import { router } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function NotFoundScreen() {
  useEffect(() => { const timer = setTimeout(() => router.replace('/'), 50); return () => clearTimeout(timer); }, []);
  return <View style={styles.screen}><ActivityIndicator color="#F7B08E" /><Text style={styles.text}>Returning to Mealora…</Text></View>;
}

const styles = StyleSheet.create({ screen: { alignItems: 'center', backgroundColor: '#241710', flex: 1, justifyContent: 'center' }, text: { color: '#CBB8AC', fontSize: 14, marginTop: 14 } });
