"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { getFirebaseAuth } from "@/config/firebase-client";
import { firebaseAuthService } from "@/services/firebase-auth-service";

type AuthSessionStatus = "LOADING" | "SIGNED_OUT" | "SIGNED_IN";

type UserRole = "CUSTOMER" | "MERCHANT" | "WORKER" | "DELIVERY_PARTNER" | "ADMIN";

interface AuthSessionValue {
  status: AuthSessionStatus;
  user: User | null;
  role: UserRole | null;
  setRole: (role: UserRole | null) => void;
  startDemoSession: (role: UserRole) => void;
  signOut: () => Promise<void>;
}

const AuthSessionContext = createContext<AuthSessionValue | null>(null);

export function AuthSessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthSessionStatus>("LOADING");
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState<UserRole | null>(null);

  useEffect(() => {
    let active = true;
    const settleTimeout = globalThis.setTimeout(() => {
      setStatus((current) => (current === "LOADING" ? "SIGNED_OUT" : current));
    }, 2500);
    try {
      const unsubscribe = onAuthStateChanged(getFirebaseAuth(), (nextUser) => {
        globalThis.clearTimeout(settleTimeout);
        setUser(nextUser);
        setStatus(nextUser ? "SIGNED_IN" : "SIGNED_OUT");
        if (!nextUser) {
          setRole(null);
          return;
        }

        // Resolve the server-side role when Firebase restores a session. The
        // Firebase user alone only proves authentication; checkout and other
        // protected APIs also require the application's CUSTOMER role.
        void firebaseAuthService
          .syncApplicationIdentity()
          .then((identity) => {
            if (!active) return;
            const nextRole = (identity.user as { role?: string } | null)?.role;
            setRole(
              nextRole === "CUSTOMER" ||
                nextRole === "MERCHANT" ||
                nextRole === "WORKER" ||
                nextRole === "DELIVERY_PARTNER" ||
                nextRole === "ADMIN"
                ? nextRole
                : null,
            );
          })
          .catch(() => {
            if (active) setRole(null);
          });
      });
      return () => {
        active = false;
        globalThis.clearTimeout(settleTimeout);
        unsubscribe();
      };
    } catch {
      active = false;
      globalThis.clearTimeout(settleTimeout);
      setUser(null);
      setStatus("SIGNED_OUT");
      setRole(null);
      return undefined;
    }
  }, []);

  const setRoleState = useCallback((newRole: UserRole | null) => {
    setRole(newRole);
  }, []);
  const startDemoSession = useCallback((demoRole: UserRole) => {
    setUser(null);
    setRole(demoRole);
    setStatus("SIGNED_IN");
  }, []);

  const value = useMemo<AuthSessionValue>(
    () => ({
      status,
      user,
      role,
      setRole: setRoleState,
      startDemoSession,
      signOut: async () => {
        await firebaseAuthService.signOut();
        setUser(null);
        setStatus("SIGNED_OUT");
        setRole(null);
      },
    }),
    [status, user, role, setRoleState, startDemoSession],
  );

  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession() {
  const session = useContext(AuthSessionContext);
  if (!session) throw new Error("useAuthSession must be used within AuthSessionProvider");
  return session;
}
