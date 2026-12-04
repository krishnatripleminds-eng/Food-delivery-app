import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
// React Native exposes this helper through Firebase's conditional auth entrypoint.
// @ts-expect-error Firebase's runtime export is missing from the declaration in this SDK.
import { getReactNativePersistence, getAuth, GoogleAuthProvider, initializeAuth, onAuthStateChanged, signInWithCredential, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

const config = { apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID };
const configured = Object.values(config).every(Boolean);
const app = configured ? (getApps()[0] ?? initializeApp(config)) : null;
const auth = app ? (() => { try { return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) }); } catch (error) { return (error as { code?: string }).code === 'auth/already-initialized' ? getAuth(app) : (() => { throw error; })(); } })() : null;

type AuthValue = { user: User | null; loading: boolean; configured: boolean; login: (email: string, password: string) => Promise<void>; loginGoogle: (idToken: string) => Promise<void>; logout: () => Promise<void>; token: () => Promise<string | null> };
const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(auth));
  useEffect(() => auth ? onAuthStateChanged(auth, (next) => { setUser(next); setLoading(false); }) : undefined, []);
  const value = useMemo<AuthValue>(() => ({ user, loading, configured, login: async (email, password) => { if (!auth) throw new Error('Firebase is not configured for this build.'); await signInWithEmailAndPassword(auth, email.trim(), password); }, loginGoogle: async (idToken) => { if (!auth) throw new Error('Firebase is not configured for this build.'); if (!idToken) throw new Error('Google did not return an identity token.'); await signInWithCredential(auth, GoogleAuthProvider.credential(idToken)); }, logout: async () => { if (auth) await signOut(auth); }, token: async () => auth?.currentUser ? auth.currentUser.getIdToken() : null }), [loading, user]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used inside AuthProvider'); return value; }
