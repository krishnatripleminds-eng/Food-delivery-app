import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Animated, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Constants from "expo-constants";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { SvgXml } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../state/auth";
import { colors } from "../theme";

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
  const insets = useSafeAreaInsets();
  const scrollY = useRef(new Animated.Value(0)).current;
  const [method, setMethod] = useState<Method>("email");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heroImageTranslateY = scrollY.interpolate({ inputRange: [-120, 0, 332], outputRange: [-48, 0, 116], extrapolate: "clamp" });
  const heroImageScale = scrollY.interpolate({ inputRange: [-120, 0], outputRange: [1.3, 1.1], extrapolate: "clamp" });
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
  return (
    <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} keyboardVerticalOffset={Platform.OS === "ios" ? 24 : 0} style={styles.screen}>
      <StatusBar style="light" />
      <Animated.ScrollView
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 32, 48) }]}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
      >
        <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
          <Animated.Image source={require("../../assets/mealora-food-landscape.png")} resizeMode="cover" style={[styles.heroImage, { transform: [{ translateY: heroImageTranslateY }, { scale: heroImageScale }] }]} />
          <View style={styles.heroShade} />
          <View style={styles.brandRow}>
            <View style={styles.brandMark}><Text style={styles.brandLetter}>M</Text></View>
            <Text style={styles.brandName}>Mealora</Text>
          </View>
          <View style={styles.heroCopy}>
            <View style={styles.routeRow}><MaterialCommunityIcons name="map-marker-path" size={18} color="#C9EE62" /><Text style={styles.routeText}>Local kitchens to your door</Text></View>
            <Text style={styles.heroTitle}>Good food,{`\n`}close by</Text>
            <Text style={styles.heroText}>Find nearby favourites and order without the guesswork</Text>
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.kicker}>Sign in to Mealora</Text>
          <Text style={styles.title}>Your table is waiting</Text>
          <Text style={styles.copy}>Keep your addresses, favourites and orders together</Text>

          <View style={styles.methodTabs}>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: method === "email" }} onPress={() => { setMethod("email"); setError(""); }} style={[styles.tab, method === "email" && styles.tabActive]}><MaterialCommunityIcons name="email-outline" size={18} color={method === "email" ? colors.green : colors.muted} /><Text style={[styles.tabText, method === "email" && styles.tabTextActive]}>Email</Text></Pressable>
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: method === "phone" }} onPress={() => { setMethod("phone"); setError(""); }} style={[styles.tab, method === "phone" && styles.tabActive]}><MaterialCommunityIcons name="cellphone" size={18} color={method === "phone" ? colors.green : colors.muted} /><Text style={[styles.tabText, method === "phone" && styles.tabTextActive]}>Mobile</Text></Pressable>
          </View>

          {method === "phone" ? (
            <>
              <Text style={styles.label}>Mobile number</Text>
              <View style={styles.phoneRow}><Text style={styles.country}>+91</Text><TextInput keyboardType="phone-pad" value={phone} onChangeText={setPhone} placeholder="10-digit mobile number" placeholderTextColor="#8B938E" style={styles.phoneInput} /></View>
              <Pressable onPress={continueWithPhone} style={({ pressed }) => [styles.primary, pressed && styles.primaryPressed]}><Text style={styles.primaryText}>Continue with mobile</Text><MaterialCommunityIcons name="arrow-right" size={19} color="#FFFDF8" /></Pressable>
            </>
          ) : (
            <>
              <Text style={styles.label}>Email address</Text>
              <TextInput autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} placeholder="you@example.com" placeholderTextColor="#8B938E" style={styles.input} />
              <Text style={styles.label}>Password</Text>
              <TextInput autoComplete="current-password" secureTextEntry value={password} onChangeText={setPassword} placeholder="Enter your password" placeholderTextColor="#8B938E" style={styles.input} />
              <Pressable disabled={busy || !email || !password} onPress={() => void submitEmail()} style={({ pressed }) => [styles.primary, (busy || !email || !password) && styles.disabled, pressed && !(busy || !email || !password) && styles.primaryPressed]}>{busy ? <ActivityIndicator color="#FFFDF8" /> : <><Text style={styles.primaryText}>Sign in</Text><MaterialCommunityIcons name="arrow-right" size={19} color="#FFFDF8" /></>}</Pressable>
            </>
          )}

          <View style={styles.dividerRow}><View style={styles.line} /><Text style={styles.or}>or use an account</Text><View style={styles.line} /></View>
          <View style={styles.socialRow}>
            <Pressable disabled={busy} onPress={() => void signInWithGoogle()} style={({ pressed }) => [styles.social, busy && styles.disabled, pressed && styles.socialPressed]}><SvgXml accessibilityLabel="Google logo" xml={googleLogo} width={19} height={19} /><Text style={styles.socialText}>Google</Text></Pressable>
            <Pressable onPress={() => setError("Apple sign-in needs to be connected in Firebase.")} style={({ pressed }) => [styles.social, pressed && styles.socialPressed]}><MaterialCommunityIcons name="apple" size={20} color={colors.ink} /><Text style={styles.socialText}>Apple</Text></Pressable>
          </View>

          {error ? <View style={styles.errorBox}><MaterialCommunityIcons name="information-outline" size={18} color={colors.danger} /><Text style={styles.error}>{error}</Text></View> : null}
          <Text style={styles.legal}>By continuing, you agree to Mealora’s Terms and Privacy Policy</Text>
        </View>
      </Animated.ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: "#F7F4EE", flex: 1 },
  scrollContent: { flexGrow: 1 },
  hero: { height: 332, justifyContent: "space-between", overflow: "hidden", paddingBottom: 44, paddingHorizontal: 24 },
  heroImage: { backgroundColor: "#123D32", bottom: -32, left: -24, position: "absolute", right: -24, top: -32 },
  heroShade: { backgroundColor: "rgba(7, 24, 19, 0.48)", bottom: 0, left: 0, position: "absolute", right: 0, top: 0 },
  brandRow: { alignItems: "center", flexDirection: "row" },
  brandMark: { alignItems: "center", backgroundColor: "#B74732", borderRadius: 10, height: 38, justifyContent: "center", width: 38 },
  brandLetter: { color: "#FFFDF8", fontSize: 19, fontWeight: "600" },
  brandName: { color: "#FFFDF8", fontSize: 20, fontWeight: "600", marginLeft: 10 },
  heroCopy: { maxWidth: 312 },
  routeRow: { alignItems: "center", flexDirection: "row", marginBottom: 12 },
  routeText: { color: "#FFFDF8", fontSize: 13, fontWeight: "500", marginLeft: 8 },
  heroTitle: { color: "#FFFDF8", fontSize: 40, fontWeight: "500", lineHeight: 42 },
  heroText: { color: "rgba(255,253,248,0.82)", fontSize: 14, lineHeight: 20, marginTop: 12, maxWidth: 280 },
  panel: { backgroundColor: "#F7F4EE", borderTopLeftRadius: 24, borderTopRightRadius: 24, marginTop: -24, paddingHorizontal: 24, paddingTop: 28 },
  kicker: { color: "#B74732", fontSize: 13, fontWeight: "500" },
  title: { color: "#1F2A25", fontSize: 29, fontWeight: "500", lineHeight: 35, marginTop: 4 },
  copy: { color: "#68766E", fontSize: 14, lineHeight: 20, marginTop: 8 },
  methodTabs: { backgroundColor: "#EDE8DE", borderRadius: 12, flexDirection: "row", marginTop: 24, padding: 4 },
  tab: { alignItems: "center", borderRadius: 8, flex: 1, flexDirection: "row", gap: 8, justifyContent: "center", minHeight: 44 },
  tabActive: { backgroundColor: "#FFFDF8", borderColor: "#DED7CB", borderWidth: 1 },
  tabText: { color: "#68766E", fontSize: 13, fontWeight: "500" },
  tabTextActive: { color: "#123D32" },
  label: { color: "#1F2A25", fontSize: 13, fontWeight: "500", marginTop: 20 },
  phoneRow: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#DED7CB", borderRadius: 10, borderWidth: 1, flexDirection: "row", marginTop: 8 },
  country: { borderRightColor: "#DED7CB", borderRightWidth: 1, color: "#123D32", fontSize: 14, fontWeight: "500", paddingHorizontal: 16, paddingVertical: 15 },
  phoneInput: { color: "#1F2A25", flex: 1, fontSize: 15, paddingHorizontal: 14, paddingVertical: 14 },
  input: { backgroundColor: "#FFFDF8", borderColor: "#DED7CB", borderRadius: 10, borderWidth: 1, color: "#1F2A25", fontSize: 15, marginTop: 8, paddingHorizontal: 16, paddingVertical: 14 },
  primary: { alignItems: "center", backgroundColor: "#123D32", borderRadius: 10, flexDirection: "row", justifyContent: "center", marginTop: 20, minHeight: 52, paddingHorizontal: 20 },
  primaryPressed: { opacity: 0.9, transform: [{ scale: 0.98 }] },
  primaryText: { color: "#FFFDF8", fontSize: 15, fontWeight: "600", marginRight: 8 },
  disabled: { opacity: 0.45 },
  dividerRow: { alignItems: "center", flexDirection: "row", gap: 12, marginVertical: 24 },
  line: { backgroundColor: "#DED7CB", flex: 1, height: 1 },
  or: { color: "#7B7266", fontSize: 12 },
  socialRow: { flexDirection: "row", gap: 12 },
  social: { alignItems: "center", backgroundColor: "#FFFDF8", borderColor: "#DED7CB", borderRadius: 10, borderWidth: 1, flex: 1, flexDirection: "row", gap: 8, justifyContent: "center", minHeight: 48 },
  socialPressed: { backgroundColor: "#EFE9DF" },
  socialText: { color: "#1F2A25", fontSize: 13, fontWeight: "500" },
  errorBox: { alignItems: "flex-start", backgroundColor: "#F8E9E4", borderColor: "#E8C5BA", borderRadius: 10, borderWidth: 1, flexDirection: "row", marginTop: 20, padding: 12 },
  error: { color: "#8D3526", flex: 1, fontSize: 12, lineHeight: 18, marginLeft: 8 },
  legal: { color: "#7B7266", fontSize: 11, lineHeight: 16, marginTop: 24, textAlign: "center" },
});

