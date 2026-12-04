import Constants from 'expo-constants';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../src/state/auth';

WebBrowser.maybeCompleteAuthSession();

const googleIds = { androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID, iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID, webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID };
// StoreClient also identifies development builds. Only Expo Go lacks custom native modules.
const expoGo = Constants.appOwnership === 'expo';
const googleReady = !expoGo && Boolean(googleIds.webClientId) && (Platform.OS === 'android' ? Boolean(googleIds.androidClientId) : Platform.OS === 'ios' ? Boolean(googleIds.iosClientId) : false);

export default function LoginScreen() {
  const auth = useAuth();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false); const [message, setMessage] = useState('');
  const submit = async () => { if (!email.trim() || !password) { setMessage('Enter your email and password.'); return; } setBusy(true); setMessage(''); try { await auth.login(email, password); router.replace('/onboarding'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Unable to sign in.'); } finally { setBusy(false); } };
  const googleSignIn = useCallback(async (idToken: string) => { setBusy(true); setMessage(''); try { await auth.loginGoogle(idToken); router.replace('/onboarding'); } catch (error) { setMessage(error instanceof Error ? error.message : 'Google sign-in failed.'); } finally { setBusy(false); } }, [auth]);

  return <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.screen}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <View style={styles.brand}><View style={styles.mark}><Text style={styles.markText}>M</Text></View><Text style={styles.eyebrow}>MEALORA DELIVERY</Text><Text style={styles.title}>Your next shift starts here.</Text><Text style={styles.subtitle}>Sign in or create your delivery-partner account. We’ll guide you through the required details before you can go online.</Text></View>
    <View style={styles.form}><Text style={styles.label}>Email address</Text><TextInput autoCapitalize="none" autoCorrect={false} keyboardType="email-address" onChangeText={setEmail} placeholder="partner@example.com" placeholderTextColor="#8A968E" style={styles.input} value={email} /><Text style={styles.label}>Password</Text><TextInput onChangeText={setPassword} placeholder="Your password" placeholderTextColor="#8A968E" secureTextEntry style={styles.input} value={password} /><Pressable disabled={busy} onPress={() => void submit()} style={[styles.button, busy && styles.disabled]}>{busy ? <ActivityIndicator color="#FFFDF8" /> : <Text style={styles.buttonText}>Continue with email</Text>}</Pressable>
      <View style={styles.divider}><View style={styles.rule} /><Text style={styles.or}>or continue with</Text><View style={styles.rule} /></View>
      {googleReady ? <GoogleSignIn busy={busy} onToken={googleSignIn} onError={setMessage} onBusy={setBusy} /> : <View style={[styles.googleButton, styles.googleDisabled]}><Image accessibilityLabel="Google logo" source={require('../assets/google-g.png')} style={styles.googleLogo} /><Text style={styles.googleText}>Continue with Google</Text></View>}
      {!googleReady ? <Text style={styles.hint}>{expoGo ? 'Google sign-in requires the Mealora Delivery development build; Expo Go does not include its native sign-in module.' : `Add the delivery app ${Platform.OS === 'android' ? 'Android' : 'iOS'} OAuth client ID and Google web client ID, then rebuild the app.`}</Text> : null}
      {message ? <Text style={styles.error}>{message}</Text> : null}
    </View><Text style={styles.note}>New partners complete a secure profile and submit it for review. Orders unlock after approval.</Text>
  </ScrollView></KeyboardAvoidingView>;
}

function GoogleSignIn({ busy, onToken, onError, onBusy }: { busy: boolean; onToken: (token: string) => Promise<void>; onError: (message: string) => void; onBusy: (busy: boolean) => void }) {
  const signIn = async () => {
    onBusy(true); onError('');
    try {
      const { GoogleSignin, isSuccessResponse } = await import('@react-native-google-signin/google-signin');
      GoogleSignin.configure({ webClientId: googleIds.webClientId, iosClientId: googleIds.iosClientId, scopes: ['email', 'profile'] });
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (!isSuccessResponse(result)) return;
      const idToken = result.data.idToken ?? (await GoogleSignin.getTokens()).idToken;
      if (!idToken) throw new Error('Google did not return an identity token. Check the web OAuth client ID.');
      await onToken(idToken);
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code === 'SIGN_IN_CANCELLED') return;
      if (error instanceof Error && /RNGoogleSignin|TurboModuleRegistry|could not be found|not registered/i.test(error.message)) onError('This installed app build does not include Google Sign-In. Install the latest Mealora Delivery development build; Expo Go cannot load this native module.');
      else if (code === 'PLAY_SERVICES_NOT_AVAILABLE') onError('Google Play services are unavailable or need an update.');
      else onError(error instanceof Error ? error.message : 'Google sign-in failed. Check the client IDs and Android signing fingerprint.');
    } finally { onBusy(false); }
  };
  return <Pressable accessibilityRole="button" accessibilityLabel="Continue with Google" disabled={busy || expoGo} onPress={() => void signIn()} style={[styles.googleButton, (busy || expoGo) && styles.disabled]}>{busy ? <ActivityIndicator color="#4285F4" /> : <Image accessibilityLabel="Google logo" source={require('../assets/google-g.png')} style={styles.googleLogo} />}<Text style={styles.googleText}>{busy ? 'Connecting…' : 'Continue with Google'}</Text></Pressable>;
}

const styles = StyleSheet.create({ screen: { backgroundColor: '#F5F2EA', flex: 1 }, content: { flexGrow: 1, justifyContent: 'space-between', padding: 24, paddingBottom: 30, paddingTop: 62 }, brand: { maxWidth: 420 }, mark: { alignItems: 'center', backgroundColor: '#123D32', borderRadius: 17, height: 54, justifyContent: 'center', width: 54 }, markText: { color: '#C9EE62', fontSize: 27, fontWeight: '900' }, eyebrow: { color: '#E85D3F', fontSize: 11, fontWeight: '900', letterSpacing: 2, marginTop: 26 }, title: { color: '#17211C', fontSize: 32, fontWeight: '900', lineHeight: 38, marginTop: 9 }, subtitle: { color: '#657169', fontSize: 14, lineHeight: 21, marginTop: 10 }, form: { backgroundColor: '#FFFDF8', borderColor: '#E2E1D6', borderRadius: 20, borderWidth: 1, marginTop: 25, padding: 17 }, label: { color: '#17211C', fontSize: 12, fontWeight: '900', marginBottom: 7, marginTop: 6 }, input: { borderColor: '#D9DED8', borderRadius: 12, borderWidth: 1, color: '#17211C', fontSize: 14, padding: 14 }, button: { alignItems: 'center', backgroundColor: '#E85D3F', borderRadius: 12, justifyContent: 'center', marginTop: 18, minHeight: 52 }, buttonText: { color: '#FFFDF8', fontSize: 14, fontWeight: '900' }, divider: { alignItems: 'center', flexDirection: 'row', gap: 10, marginVertical: 18 }, rule: { backgroundColor: '#E2E1D6', flex: 1, height: 1 }, or: { color: '#7A857D', fontSize: 11 }, googleButton: { alignItems: 'center', backgroundColor: '#FFFDF8', borderColor: '#D9DED8', borderRadius: 12, borderWidth: 1, flexDirection: 'row', gap: 10, justifyContent: 'center', minHeight: 50 }, googleDisabled: { opacity: 0.65 }, googleLogo: { height: 20, resizeMode: 'contain', width: 20 }, googleText: { color: '#17211C', fontSize: 13, fontWeight: '800' }, disabled: { opacity: 0.55 }, hint: { color: '#8A5546', fontSize: 11, lineHeight: 16, marginTop: 10, textAlign: 'center' }, error: { color: '#B4432F', fontSize: 12, lineHeight: 17, marginTop: 11 }, note: { color: '#7A857D', fontSize: 11, lineHeight: 16, marginTop: 18, textAlign: 'center' } });
