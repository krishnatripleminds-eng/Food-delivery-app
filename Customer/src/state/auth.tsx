import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, initializeAuth, onAuthStateChanged, PhoneAuthProvider, signInWithCredential, signInWithEmailAndPassword, signOut, updatePhoneNumber, type ApplicationVerifier, type Auth, type User } from 'firebase/auth';
// Metro resolves @firebase/auth through its React Native entry, which exports
// this helper. The package's generic TypeScript entry omits the RN-only symbol.
// @ts-expect-error React Native conditional export is available at runtime.
import { getReactNativePersistence } from '@firebase/auth';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authenticatedJson } from '../services/restaurant-api';

const config = { apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY, authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN, projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID, appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID };
const configured = Object.values(config).every(Boolean);
const app = configured ? (getApps()[0] ?? initializeApp(config)) : null;
const createPersistentAuth = (): Auth | null => {
  if (!app) return null;
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) });
  } catch (error) {
    // Fast Refresh can evaluate this module after Auth has already initialized.
    // Reuse that instance without replacing its configured persistence.
    if ((error as { code?: string }).code === 'auth/already-initialized') return getAuth(app);
    throw error;
  }
};
const auth = createPersistentAuth();
type BackendSyncStatus = 'idle' | 'syncing' | 'synced' | 'failed';
type AuthContextValue = { user: User | null; loading: boolean; configured: boolean; backendSyncStatus: BackendSyncStatus; backendSyncError: string; syncBackendAccount: () => Promise<void>; login: (email: string, password: string) => Promise<void>; loginWithGoogle: (idToken: string, accessToken?: string) => Promise<void>; requestPhoneVerification: (phoneNumber: string, verifier: ApplicationVerifier) => Promise<string>; confirmPhoneVerification: (verificationId: string, code: string) => Promise<void>; logout: () => Promise<void>; token: () => Promise<string | null> };
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null); const [loading, setLoading] = useState(Boolean(auth));
  const [backendSyncStatus, setBackendSyncStatus] = useState<BackendSyncStatus>('idle');
  const [backendSyncError, setBackendSyncError] = useState('');
  const syncGeneration = useRef(0);
  const mounted = useRef(false);

  const syncUserWithBackend = useCallback(async (target: User, generation: number) => {
    setBackendSyncStatus('syncing');
    setBackendSyncError('');
    try {
      const idToken = await target.getIdToken();
      await authenticatedJson('/auth/me', idToken);
      if (mounted.current && generation === syncGeneration.current) setBackendSyncStatus('synced');
    } catch (error) {
      if (mounted.current && generation === syncGeneration.current) {
        setBackendSyncStatus('failed');
        setBackendSyncError(error instanceof Error ? error.message : 'Could not sync this account with Mealora.');
      }
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    if (!auth) return () => { mounted.current = false; };
    const unsubscribe = onAuthStateChanged(auth, (next: User | null) => {
      const generation = ++syncGeneration.current;
      setUser(next);
      setLoading(false);
      if (!next) {
        setBackendSyncStatus('idle');
        setBackendSyncError('');
        return;
      }
      void syncUserWithBackend(next, generation);
    });
    return () => {
      mounted.current = false;
      syncGeneration.current += 1;
      unsubscribe();
    };
  }, [syncUserWithBackend]);

  const syncBackendAccount = useCallback(async () => {
    if (!user) return;
    const generation = ++syncGeneration.current;
    await syncUserWithBackend(user, generation);
  }, [syncUserWithBackend, user]);

  const value = useMemo(() => ({ user, loading, configured, backendSyncStatus, backendSyncError, syncBackendAccount, login: async (email: string, password: string) => { if (!auth) throw new Error('Firebase authentication is not configured for this build.'); await signInWithEmailAndPassword(auth, email.trim(), password); }, loginWithGoogle: async (idToken: string, accessToken?: string) => { if (!auth) throw new Error('Firebase authentication is not configured for this build.'); await signInWithCredential(auth, GoogleAuthProvider.credential(idToken, accessToken)); }, requestPhoneVerification: async (phoneNumber: string, verifier: ApplicationVerifier) => { if (!auth || !user) throw new Error('Sign in before adding a mobile number.'); return new PhoneAuthProvider(auth).verifyPhoneNumber(phoneNumber, verifier); }, confirmPhoneVerification: async (verificationId: string, code: string) => { if (!auth || !user) throw new Error('Sign in before verifying a mobile number.'); await updatePhoneNumber(user, PhoneAuthProvider.credential(verificationId, code)); }, logout: async () => { if (auth) await signOut(auth); }, token: async () => user ? user.getIdToken() : null }), [user, loading, backendSyncStatus, backendSyncError, syncBackendAccount]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { const value = useContext(AuthContext); if (!value) throw new Error('useAuth must be used inside AuthProvider'); return value; }
