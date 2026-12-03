import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getProfile, updateProfile } from "../services/restaurant-api";
import { useAuth } from "../state/auth";

const PROFILE_DRAFT_KEY = "mealora.profile.draft";

type ProfileDraft = { name?: string; phone?: string };

function normalizePhone(value: string) {
  const digits = value.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return value.trim().startsWith("+") ? `+${digits}` : digits;
}

function validPhone(value: string) {
  return /^\+[1-9]\d{9,14}$/.test(normalizePhone(value));
}

export default function ProfileScreen() {
  const auth = useAuth();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [savedPhone, setSavedPhone] = useState("");
  const [editingPhone, setEditingPhone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void (async () => {
      const token = await auth.token();
      if (!token) { router.replace("/login"); return; }
      const profile = await getProfile(token).catch(() => null);
      const saved = await AsyncStorage.getItem(`${PROFILE_DRAFT_KEY}:${auth.user?.uid ?? "guest"}`).catch(() => null);
      const draft = saved ? JSON.parse(saved) as ProfileDraft : {};
      const initialPhone = profile?.phone ?? draft.phone ?? auth.user?.phoneNumber ?? "";
      setName(profile?.displayName ?? draft.name ?? auth.user?.displayName ?? "");
      setPhone(initialPhone);
      setSavedPhone(initialPhone);
    })();
  }, [auth]);

  const saveProfile = async () => {
    const value = name.trim();
    const normalizedPhone = phone.trim() ? normalizePhone(phone) : "";
    const token = await auth.token();
    if (!token) { router.replace("/login"); return; }
    if (value.length < 2) { setMessage("Enter at least 2 characters for your name."); return; }
    if (normalizedPhone && !validPhone(normalizedPhone)) { setMessage("Enter a valid mobile number, for example 9554656914."); return; }
    setSaving(true);
    setMessage("");
    try {
      const draftKey = `${PROFILE_DRAFT_KEY}:${auth.user?.uid ?? "guest"}`;
      await AsyncStorage.setItem(draftKey, JSON.stringify({ name: value, phone: normalizedPhone } satisfies ProfileDraft));
      try { await updateProfile(token, value); } catch { /* The local copy remains usable while the API is offline. */ }
      setPhone(normalizedPhone);
      setSavedPhone(normalizedPhone);
      setEditingPhone(false);
      setMessage("Profile saved on this device.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Profile could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  if (!auth.user) return <View style={styles.screen}><ActivityIndicator color="#F2634B" style={styles.loader} /></View>;
  const initials = (name || auth.user.email || "G").split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const phoneReady = Boolean(savedPhone && validPhone(savedPhone));

  return <View style={styles.screen}><StatusBar style="dark" /><ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
    <Pressable onPress={() => router.back()} style={styles.back}><MaterialCommunityIcons name="arrow-left" size={19} color="#123D32" /><Text style={styles.backText}>Account</Text></Pressable>
    <Text style={styles.eyebrow}>PERSONAL DETAILS</Text><Text style={styles.title}>My profile</Text><Text style={styles.subtitle}>Keep your details ready for smoother delivery and checkout.</Text>
    <View style={styles.avatar}><Text style={styles.avatarText}>{initials || "G"}</Text></View>
    <View style={styles.card}>
      <Text style={styles.label}>Full name</Text><TextInput value={name} onChangeText={(value) => { setName(value); setMessage(""); }} placeholder="Enter your name" placeholderTextColor="#9B9E9B" style={styles.input} autoCapitalize="words" /><Text style={styles.helper}>This name is shown on your orders and delivery details.</Text>
      <Text style={styles.label}>Email address</Text><View style={styles.readonly}><MaterialCommunityIcons name="email-outline" size={19} color="#7A847D" /><Text style={styles.readonlyText}>{auth.user.email || "Not available"}</Text><MaterialCommunityIcons name="check-circle-outline" size={18} color="#23815E" /></View>
      <View style={styles.fieldHeading}><Text style={styles.label}>Mobile number</Text><Text style={phoneReady ? styles.verified : styles.optional}>{phoneReady ? "READY FOR ORDERS" : "OPTIONAL"}</Text></View>
      {phoneReady && !editingPhone ? <View style={styles.readonly}><MaterialCommunityIcons name="cellphone-check" size={19} color="#23815E" /><Text style={styles.readonlyText}>{savedPhone}</Text><Pressable onPress={() => { setEditingPhone(true); setMessage(""); }}><Text style={styles.change}>Change</Text></Pressable></View> : <><TextInput value={phone} onChangeText={(value) => { setPhone(value); setMessage(""); }} placeholder="+91 98765 43210" placeholderTextColor="#9B9E9B" style={styles.input} keyboardType="phone-pad" /><Text style={styles.helper}>We’ll check the format and save the number locally. SMS verification is not required for this preview app.</Text>{editingPhone && <Pressable onPress={() => { setPhone(savedPhone); setEditingPhone(false); setMessage(""); }}><Text style={styles.cancel}>Cancel number change</Text></Pressable>}</>}
      <Pressable disabled={saving} onPress={() => void saveProfile()} style={[styles.save, saving && styles.disabled]}>{saving ? <ActivityIndicator color="#FFFDF8" /> : <><Text style={styles.saveText}>Save profile</Text><MaterialCommunityIcons name="check" size={19} color="#FFFDF8" /></>}</Pressable>{message ? <Text style={[styles.message, message.includes("saved") && styles.success]}>{message}</Text> : null}
    </View>
    <View style={styles.tip}><MaterialCommunityIcons name="shield-check-outline" size={21} color="#123D32" /><View style={styles.tipCopy}><Text style={styles.tipTitle}>Your details stay available</Text><Text style={styles.tipText}>Mealora keeps your profile draft on this device so checkout still works when the local API is offline.</Text></View></View>
  </ScrollView></View>;
}

const styles = StyleSheet.create({ screen: { backgroundColor: "#F5F2EA", flex: 1 }, content: { padding: 20, paddingBottom: 44, paddingTop: 48 }, loader: { flex: 1 }, back: { alignItems: "center", flexDirection: "row", gap: 7, marginBottom: 26 }, backText: { color: "#123D32", fontSize: 13, fontWeight: "800" }, eyebrow: { color: "#F2634B", fontSize: 10, fontWeight: "900", letterSpacing: 1.8 }, title: { color: "#202824", fontSize: 31, fontWeight: "900", marginTop: 7 }, subtitle: { color: "#737A74", fontSize: 13, lineHeight: 19, marginTop: 7 }, avatar: { alignItems: "center", alignSelf: "center", backgroundColor: "#C9EE62", borderRadius: 43, height: 86, justifyContent: "center", marginVertical: 22, width: 86 }, avatarText: { color: "#123D32", fontSize: 28, fontWeight: "900" }, card: { backgroundColor: "#FFFDF8", borderColor: "#E2E1D6", borderRadius: 22, borderWidth: 1, padding: 16 }, label: { color: "#202824", fontSize: 12, fontWeight: "900", marginBottom: 7, marginTop: 4 }, fieldHeading: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" }, verified: { color: "#23815E", fontSize: 9, fontWeight: "900", marginBottom: 7 }, optional: { color: "#89918B", fontSize: 9, fontWeight: "900", marginBottom: 7 }, input: { borderColor: "#DCDCD1", borderRadius: 12, borderWidth: 1, color: "#202824", fontSize: 14, padding: 13 }, helper: { color: "#89918B", fontSize: 11, lineHeight: 16, marginBottom: 15, marginTop: 6 }, readonly: { alignItems: "center", backgroundColor: "#F4F3EC", borderRadius: 12, flexDirection: "row", gap: 9, padding: 13 }, readonlyText: { color: "#68726B", flex: 1, fontSize: 13 }, change: { color: "#F2634B", fontSize: 12, fontWeight: "900" }, cancel: { color: "#89918B", fontSize: 11, marginTop: 10, textAlign: "center" }, save: { alignItems: "center", backgroundColor: "#F2634B", borderRadius: 12, flexDirection: "row", gap: 7, justifyContent: "center", marginTop: 21, minHeight: 50 }, disabled: { opacity: 0.6 }, saveText: { color: "#FFFDF8", fontSize: 14, fontWeight: "900" }, message: { color: "#B34B39", fontSize: 12, lineHeight: 17, marginTop: 11, textAlign: "center" }, success: { color: "#23815E" }, tip: { alignItems: "flex-start", backgroundColor: "#E6F4C8", borderRadius: 17, flexDirection: "row", marginTop: 16, padding: 14 }, tipCopy: { flex: 1, marginLeft: 10 }, tipTitle: { color: "#123D32", fontSize: 13, fontWeight: "900" }, tipText: { color: "#476A53", fontSize: 11, lineHeight: 16, marginTop: 3 } });
