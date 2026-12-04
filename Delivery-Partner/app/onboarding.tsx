import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { deliveryApi } from '../src/services/api';
import { useAuth } from '../src/state/auth';

type Form = { fullName: string; phone: string; city: string; vehicleType: string; vehicleNumber: string; licenceNumber: string; emergencyContact: string };
const blank: Form = { fullName: '', phone: '', city: '', vehicleType: 'Bike', vehicleNumber: '', licenceNumber: '', emergencyContact: '' };

export default function OnboardingScreen() {
  const auth = useAuth();
  const [form, setForm] = useState<Form>(blank);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [approval, setApproval] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    const token = await auth.token();
    if (!token) { router.replace('/login'); return; }
    try {
      await deliveryApi.register(token);
      const result = await deliveryApi.onboarding(token);
      const application = result.application;
      if (application?.approvalStatus === 'APPROVED') { router.replace('/'); return; }
      if (application) {
        setForm({
          fullName: String(application.fullName ?? ''), phone: String(application.phone ?? ''), city: String(application.city ?? ''),
          vehicleType: String(application.vehicleType ?? 'Bike'), vehicleNumber: String(application.vehicleNumber ?? ''),
          licenceNumber: String(application.licenceNumber ?? ''), emergencyContact: String(application.emergencyContact ?? ''),
        });
        setApproval(String(application.approvalStatus ?? ''));
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Could not load your partner application.'); }
    finally { setLoading(false); }
  }, [auth]);
  useEffect(() => { void load(); }, [load]);

  const change = (key: keyof Form, value: string) => setForm((current) => ({ ...current, [key]: value }));
  const submit = async () => {
    const token = await auth.token();
    if (!token) { router.replace('/login'); return; }
    if (Object.values(form).some((value) => !value.trim())) { setMessage('Complete each field before submitting.'); return; }
    if (form.phone.replace(/\D/g, '').length < 10 || form.emergencyContact.replace(/\D/g, '').length < 10) { setMessage('Enter valid 10-digit mobile numbers.'); return; }
    if (form.vehicleNumber.trim().length < 4 || form.licenceNumber.trim().length < 5) { setMessage('Check the vehicle registration and licence numbers.'); return; }
    setBusy(true); setMessage('');
    try { const result = await deliveryApi.submitOnboarding(token, { ...form, fullName: form.fullName.trim(), phone: form.phone.trim(), city: form.city.trim(), vehicleNumber: form.vehicleNumber.trim().toUpperCase(), licenceNumber: form.licenceNumber.trim().toUpperCase() }); setApproval(String(result.approvalStatus ?? 'SUBMITTED')); setMessage('Application sent. We’ll let you know when the team reviews it.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Application could not be submitted.'); }
    finally { setBusy(false); }
  };

  if (auth.loading || loading) return <View style={styles.center}><ActivityIndicator color={stylesVars.coral} /></View>;
  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.screen}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.top}><Pressable onPress={() => void auth.logout().then(() => router.replace('/login'))} style={styles.signOut}><MaterialCommunityIcons name="logout" size={17} color={stylesVars.green} /><Text style={styles.signOutText}>Sign out</Text></Pressable><Text style={styles.eyebrow}>DELIVERY PARTNER / ONBOARDING</Text><Text style={styles.title}>{approval === 'SUBMITTED' ? 'Application received' : approval === 'REJECTED' ? 'Update your details' : 'Let’s set up your account.'}</Text><Text style={styles.subtitle}>Share your driver and vehicle details. You can start receiving orders after Mealora reviews and approves your application.</Text></View>
    {approval === 'SUBMITTED' ? <View style={styles.status}><MaterialCommunityIcons name="clock-check-outline" size={22} color={stylesVars.green} /><View style={styles.statusCopy}><Text style={styles.statusTitle}>Under review</Text><Text style={styles.statusText}>Your profile is with the Mealora team. You can update your details below if needed.</Text></View></View> : null}
    <View style={styles.card}><Text style={styles.section}>About you</Text><Field label="Full name" value={form.fullName} onChange={(v) => change('fullName', v)} placeholder="As shown on your documents" /><Field label="Mobile number" value={form.phone} onChange={(v) => change('phone', v)} placeholder="10-digit number" keyboard="phone-pad" /><Field label="Service city" value={form.city} onChange={(v) => change('city', v)} placeholder="e.g. Bengaluru" /><Field label="Emergency contact" value={form.emergencyContact} onChange={(v) => change('emergencyContact', v)} placeholder="10-digit contact number" keyboard="phone-pad" />
      <Text style={styles.section}>Vehicle & licence</Text><Text style={styles.label}>Vehicle type</Text><View style={styles.choices}>{['Bike', 'Scooter', 'Bicycle', 'Car'].map((item) => <Pressable key={item} onPress={() => change('vehicleType', item)} style={[styles.choice, form.vehicleType === item && styles.choiceSelected]}><Text style={[styles.choiceText, form.vehicleType === item && styles.choiceTextSelected]}>{item}</Text></Pressable>)}</View><Field label="Vehicle registration number" value={form.vehicleNumber} onChange={(v) => change('vehicleNumber', v.toUpperCase())} placeholder="e.g. KA01AB1234" autoCapitalize="characters" /><Field label="Driving licence number" value={form.licenceNumber} onChange={(v) => change('licenceNumber', v.toUpperCase())} placeholder="Enter licence number" autoCapitalize="characters" />
    </View>
    <View style={styles.privacy}><MaterialCommunityIcons name="shield-lock-outline" size={21} color={stylesVars.green} /><View style={styles.privacyCopy}><Text style={styles.privacyTitle}>KYC and payout setup needs secure storage</Text><Text style={styles.privacyText}>Aadhaar/PAN, your face photo, licence scans, and bank details are not collected or saved by this form. The current API has no private encrypted KYC vault or document upload service. Your driver, contact, and vehicle details are submitted to Mealora for review.</Text></View></View>
    {message ? <Text style={[styles.feedback, message.startsWith('Application sent') && styles.success]}>{message}</Text> : null}
    <Pressable disabled={busy} onPress={() => void submit()} style={[styles.submit, busy && styles.disabled]}>{busy ? <ActivityIndicator color="#FFFDF8" /> : <Text style={styles.submitText}>{approval === 'SUBMITTED' ? 'Update application' : 'Submit for review'}</Text>}</Pressable>
    <Text style={styles.footnote}>Your profile stays offline until the application is approved. Payout setup will be requested through a protected flow before earnings can be paid. Never share an OTP or UPI PIN with anyone claiming to review your application.</Text>
  </ScrollView></KeyboardAvoidingView>;
}

function Field({ label, value, onChange, placeholder, keyboard, autoCapitalize }: { label: string; value: string; onChange: (value: string) => void; placeholder: string; keyboard?: 'phone-pad' | 'numeric'; autoCapitalize?: 'characters' | 'none' }) { return <View style={styles.field}><Text style={styles.label}>{label}</Text><TextInput autoCapitalize={autoCapitalize ?? 'words'} autoCorrect={false} keyboardType={keyboard ?? 'default'} onChangeText={onChange} placeholder={placeholder} placeholderTextColor="#89958C" style={styles.input} value={value} /></View>; }

const stylesVars = { bg: '#F5F2EA', surface: '#FFFDF8', ink: '#17211C', muted: '#657169', green: '#123D32', lime: '#C9EE62', coral: '#E85D3F', line: '#E2E1D6' };
const styles = StyleSheet.create({ screen: { backgroundColor: stylesVars.bg, flex: 1 }, content: { padding: 20, paddingBottom: 40, paddingTop: 55 }, center: { alignItems: 'center', backgroundColor: stylesVars.bg, flex: 1, justifyContent: 'center' }, top: { marginBottom: 17 }, signOut: { alignItems: 'center', alignSelf: 'flex-end', flexDirection: 'row', gap: 5, marginBottom: 18 }, signOutText: { color: stylesVars.green, fontSize: 12, fontWeight: '800' }, eyebrow: { color: stylesVars.coral, fontSize: 10, fontWeight: '900', letterSpacing: 1.5 }, title: { color: stylesVars.ink, fontSize: 28, fontWeight: '900', lineHeight: 34, marginTop: 7 }, subtitle: { color: stylesVars.muted, fontSize: 13, lineHeight: 19, marginTop: 8 }, status: { alignItems: 'center', backgroundColor: '#E7F2D1', borderRadius: 14, flexDirection: 'row', marginBottom: 13, padding: 13 }, statusCopy: { flex: 1, marginLeft: 9 }, statusTitle: { color: stylesVars.green, fontSize: 13, fontWeight: '900' }, statusText: { color: '#536B59', fontSize: 11, lineHeight: 16, marginTop: 3 }, card: { backgroundColor: stylesVars.surface, borderColor: stylesVars.line, borderRadius: 18, borderWidth: 1, padding: 15 }, section: { color: stylesVars.ink, fontSize: 16, fontWeight: '900', marginBottom: 4, marginTop: 7 }, field: { marginTop: 11 }, label: { color: stylesVars.ink, fontSize: 11, fontWeight: '800', marginBottom: 6 }, input: { backgroundColor: '#FFFEFB', borderColor: '#D9DED8', borderRadius: 11, borderWidth: 1, color: stylesVars.ink, fontSize: 13, minHeight: 47, paddingHorizontal: 12 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginBottom: 2, marginTop: 4 }, choice: { borderColor: '#D9DED8', borderRadius: 10, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 9 }, choiceSelected: { backgroundColor: stylesVars.green, borderColor: stylesVars.green }, choiceText: { color: stylesVars.muted, fontSize: 11, fontWeight: '700' }, choiceTextSelected: { color: stylesVars.lime }, privacy: { alignItems: 'flex-start', backgroundColor: '#FFF1D6', borderRadius: 14, flexDirection: 'row', marginTop: 13, padding: 13 }, privacyCopy: { flex: 1, marginLeft: 9 }, privacyTitle: { color: '#704829', fontSize: 12, fontWeight: '900' }, privacyText: { color: '#755533', fontSize: 10, lineHeight: 15, marginTop: 5 }, feedback: { color: '#B4432F', fontSize: 12, lineHeight: 17, marginTop: 12 }, success: { color: '#287454' }, submit: { alignItems: 'center', backgroundColor: stylesVars.coral, borderRadius: 13, justifyContent: 'center', marginTop: 13, minHeight: 51 }, submitText: { color: '#FFFDF8', fontSize: 13, fontWeight: '900' }, disabled: { opacity: 0.55 }, footnote: { color: stylesVars.muted, fontSize: 10, lineHeight: 15, marginTop: 12, textAlign: 'center' } });
