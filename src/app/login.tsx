import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import Constants from "expo-constants";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SvgXml } from "react-native-svg";
import { useAuth } from "../state/auth";
import { colors, radii, shadows, spacing } from "../theme";

type Method = "phone" | "email";

const rawGoogleWebClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim();
const rawGoogleIosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim();
const googleConfigured = Boolean(rawGoogleWebClientId);
const explainGoogleError = (cause: unknown) => {
  const message = cause instanceof Error ? cause.message : String(cause ?? "");
  const normalized = message.toLowerCase();
  if (normalized.includes("redirect_uri_mismatch")) return "Google rejected the callback URL. Rebuild this app so it uses the Mealora native redirect scheme.";
  if (normalized.includes("invalid_client") || normalized.includes("client was not found")) return "Google rejected the OAuth client. Check the client ID for this app's package or bundle ID.";
  if (normalized.includes("policy") || normalized.includes("access blocked") || normalized.includes("unverified") || normalized.includes("access_denied")) return "Google blocked this app because the OAuth consent screen or test-user access is incomplete.";
  return message || "Google sign-in failed. Check the OAuth configuration and try again.";
};

const googleLogo = `<svg width="20" height="20" viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.82 0 6.73 5.48 2.78 13.44l7.98 6.19C12.65 13.2 17.9 9.5 24 9.5z"/><path fill="#4285F4" d="M46.49 24.55c0-1.64-.15-3.22-.42-4.73H24v9.03h12.65c-.54 2.9-2.18 5.36-4.64 7.01l7.52 5.84C43.91 37.45 46.49 31.5 46.49 24.55z"/><path fill="#FBBC05" d="M10.76 28.37A14.5 14.5 0 0 1 10 24c0-1.52.26-3 .76-4.37l-7.98-6.19A24.05 24.05 0 0 0 0 24c0 3.82.91 7.44 2.78 10.56l7.98-6.19z"/><path fill="#34A853" d="M24 48c6.48 0 11.92-2.14 15.89-5.84l-7.52-5.84c-2.08 1.4-4.73 2.23-8.37 2.23-6.1 0-11.35-3.7-13.24-9.13l-7.98 6.19C6.73 42.52 14.82 48 24 48z"/></svg>`;

export default function LoginScreen() {
  const auth = useAuth();
  const [method, setMethod] = useState<Method>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submitEmail = async () => { setBusy(true); setError(""); try { await auth.login(email.trim(), password); router.replace("/"); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to sign in."); } finally { setBusy(false); } };
  const continueWithPhone = () => setError(phone.trim().length >= 10 ? "Phone verification will be available once SMS authentication is connected." : "Enter a valid 10-digit mobile number.");
  const signInWithGoogle = async () => {
    if (!googleConfigured) { setError("Google sign-in is not configured. Add the Web OAuth client ID to the app environment and restart the app."); return; }
    if (Constants.appOwnership === "expo") {
      setError("Google sign-in cannot finish reliably in Expo Go. Install the Mealora development build, then try again.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      // Load this native module only when running a Mealora build. Importing it
      // at module scope crashes Expo Go because Expo Go has no RNGoogleSignin.
      const { GoogleSignin, isSuccessResponse } = await import("@react-native-google-signin/google-signin");
      GoogleSignin.configure({ webClientId: rawGoogleWebClientId, iosClientId: rawGoogleIosClientId });
      if (Platform.OS === "android") await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      if (!isSuccessResponse(result)) return;
      if (!result.data.idToken) throw new Error("Google did not return an ID token. Check the Web OAuth client configuration.");
      await auth.loginWithGoogle(result.data.idToken);
      router.replace("/");
    } catch (cause) {
      setError(explainGoogleError(cause));
    } finally {
      setBusy(false);
    }
  };
  return <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 24 : 0} style={styles.screen}><StatusBar style="dark" /><ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={[styles.content, { paddingBottom: 160 }]} keyboardDismissMode="interactive" keyboardShouldPersistTaps="handled">
    <View style={styles.topRow}><View style={styles.brand}><Text style={styles.brandLetter}>M</Text></View></View>
    <View style={styles.heroArt}><View style={styles.heroPlate}><MaterialCommunityIcons name="silverware-fork-knife" size={42} color={colors.green} /></View><View style={styles.sparkOne} /><View style={styles.sparkTwo} /></View>
    <Text style={styles.eyebrow}>WELCOME TO MEALORA</Text><Text style={styles.title}>Your next favourite{`\n`}meal starts here.</Text><Text style={styles.copy}>Discover delicious food nearby, save your favourites, and order in a few taps.</Text>
    <View style={styles.methodTabs}><Pressable onPress={() => { setMethod("phone"); setError(""); }} style={[styles.tab, method === "phone" && styles.tabActive]}><MaterialCommunityIcons name="cellphone" size={18} color={method === "phone" ? colors.green : colors.muted} /><Text style={[styles.tabText, method === "phone" && styles.tabTextActive]}>Mobile</Text></Pressable><Pressable onPress={() => { setMethod("email"); setError(""); }} style={[styles.tab, method === "email" && styles.tabActive]}><MaterialCommunityIcons name="email-outline" size={18} color={method === "email" ? colors.green : colors.muted} /><Text style={[styles.tabText, method === "email" && styles.tabTextActive]}>Email</Text></Pressable></View>
    {method === "phone" ? <><Text style={styles.label}>Mobile number</Text><View style={styles.phoneRow}><Text style={styles.country}>+91</Text><TextInput autoFocus keyboardType="phone-pad" value={phone} onChangeText={setPhone} placeholder="Enter your mobile number" placeholderTextColor={colors.muted} style={styles.phoneInput} /></View><Pressable onPress={continueWithPhone} style={styles.primary}><Text style={styles.primaryText}>Continue with mobile</Text><MaterialCommunityIcons name="arrow-right" size={20} color={colors.green} /></Pressable></> : <><Text style={styles.label}>Email address</Text><TextInput autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor={colors.muted} style={styles.input} /><Text style={styles.label}>Password</Text><TextInput secureTextEntry value={password} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor={colors.muted} style={styles.input} /><Pressable disabled={busy || !email || !password} onPress={() => void submitEmail()} style={[styles.primary, (busy || !email || !password) && styles.disabled]}>{busy ? <ActivityIndicator color={colors.green} /> : <><Text style={styles.primaryText}>Sign in with email</Text><MaterialCommunityIcons name="arrow-right" size={20} color={colors.green} /></>}</Pressable></>}
    <View style={styles.dividerRow}><View style={styles.line} /><Text style={styles.or}>or continue with</Text><View style={styles.line} /></View><View style={styles.socialRow}><Pressable disabled={busy} onPress={() => void signInWithGoogle()} style={[styles.social, busy && styles.disabled]}><SvgXml accessibilityLabel="Google logo" xml={googleLogo} width={20} height={20} /><Text style={styles.socialText}>Google</Text></Pressable><Pressable onPress={() => setError("Apple sign-in needs to be connected in Firebase.")} style={styles.social}><MaterialCommunityIcons name="apple" size={20} color={colors.ink} /><Text style={styles.socialText}>Apple</Text></Pressable></View>
    {error ? <Text style={styles.error}>{error}</Text> : null}<Text style={styles.legal}>By continuing, you agree to Mealora’s Terms and Privacy Policy.</Text>
  </ScrollView></KeyboardAvoidingView>;
}

const styles = StyleSheet.create({ screen: { backgroundColor: colors.canvas, flex: 1 }, content: { padding: spacing.xl, paddingBottom: 42, paddingTop: 42 }, topRow: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" }, brand: { alignItems: "center", backgroundColor: colors.coral, borderRadius: 15, height: 48, justifyContent: "center", width: 48 }, brandLetter: { color: colors.surface, fontSize: 23, fontWeight: "900" }, close: { alignItems: "center", backgroundColor: colors.surface, borderRadius: 20, height: 40, justifyContent: "center", width: 40 }, heroArt: { alignItems: "center", height: 88, justifyContent: "center", marginTop: 10 }, heroPlate: { alignItems: "center", backgroundColor: colors.yellow, borderRadius: 42, height: 76, justifyContent: "center", width: 76 }, sparkOne: { backgroundColor: colors.coral, borderRadius: 5, height: 10, position: "absolute", right: "27%", top: 13, transform: [{ rotate: "45deg" }], width: 10 }, sparkTwo: { backgroundColor: colors.peach, borderRadius: 4, bottom: 10, height: 8, left: "27%", position: "absolute", transform: [{ rotate: "45deg" }], width: 8 }, eyebrow: { color: colors.coral, fontSize: 10, fontWeight: "900", letterSpacing: 1.8, marginTop: 10, textAlign: "center" }, title: { color: colors.ink, fontSize: 31, fontWeight: "900", lineHeight: 36, marginTop: 8, textAlign: "center" }, copy: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 9, textAlign: "center" }, methodTabs: { backgroundColor: colors.surfaceMuted, borderRadius: 15, flexDirection: "row", marginTop: 22, padding: 4 }, tab: { alignItems: "center", borderRadius: 11, flex: 1, flexDirection: "row", gap: 7, justifyContent: "center", paddingVertical: 11 }, tabActive: { backgroundColor: colors.surface, ...shadows.card }, tabText: { color: colors.muted, fontSize: 12, fontWeight: "800" }, tabTextActive: { color: colors.green }, label: { color: colors.ink, fontSize: 12, fontWeight: "800", marginTop: 17 }, phoneRow: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, borderWidth: 1, flexDirection: "row", marginTop: 7 }, country: { borderRightColor: colors.border, borderRightWidth: 1, color: colors.green, fontSize: 14, fontWeight: "900", paddingHorizontal: 14, paddingVertical: 14 }, phoneInput: { color: colors.ink, flex: 1, fontSize: 14, paddingHorizontal: 13, paddingVertical: 14 }, input: { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, borderWidth: 1, color: colors.ink, fontSize: 14, marginTop: 7, padding: 14 }, primary: { alignItems: "center", backgroundColor: colors.yellow, borderRadius: radii.md, flexDirection: "row", justifyContent: "center", marginTop: 17, minHeight: 52, padding: 14 }, primaryText: { color: colors.green, fontSize: 14, fontWeight: "900", marginRight: 8 }, disabled: { opacity: 0.5 }, dividerRow: { alignItems: "center", flexDirection: "row", gap: 9, marginVertical: 20 }, line: { backgroundColor: colors.border, flex: 1, height: 1 }, or: { color: colors.muted, fontSize: 11 }, socialRow: { flexDirection: "row", gap: 10 }, social: { alignItems: "center", backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radii.md, borderWidth: 1, flex: 1, flexDirection: "row", gap: 8, justifyContent: "center", minHeight: 48 }, google: { color: "#4285F4", fontSize: 19, fontWeight: "900" }, socialText: { color: colors.ink, fontSize: 12, fontWeight: "800" }, error: { color: colors.danger, fontSize: 12, lineHeight: 18, marginTop: 12, textAlign: "center" }, legal: { color: colors.muted, fontSize: 10, lineHeight: 15, marginTop: 18, textAlign: "center" }, guest: { color: colors.green, fontSize: 12, fontWeight: "800", marginTop: 16, textAlign: "center" } });

