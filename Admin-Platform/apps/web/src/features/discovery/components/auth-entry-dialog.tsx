"use client";

import Link from "next/link";
import { UserIcon } from "@/components/ui/icons";
import { landingAuthRoutes } from "@/features/auth/auth-config";
import { useAuthSession } from "@/state/auth-session";

export function AuthEntryDialog({ compact = false }: { compact?: boolean }) {
  const { status } = useAuthSession();

  if (status === "LOADING") return null;

  if (status === "SIGNED_IN") {
    if (compact) {
      return (
        <Link className="header__profile-button" href="/account" aria-label="Open your account" title="Account">
          <UserIcon aria-hidden="true" width="19" height="19" />
        </Link>
      );
    }
    return (
      <div className="header__auth-links">
        <Link className="header__login header__profile" href="/account">
          <UserIcon />
          <span>Account</span>
        </Link>
      </div>
    );
  }

  if (compact) {
    return (
      <Link className="header__cta" href={landingAuthRoutes.login}>
        Sign In
        <span aria-hidden="true">→</span>
      </Link>
    );
  }

  return (
    <div className="header__auth-links">
      <Link className="header__login" href={landingAuthRoutes.login}>
        <UserIcon />
        <span>Log in</span>
      </Link>
      <Link className="header__signup" href={landingAuthRoutes.signup}>
        Sign up
      </Link>
    </div>
  );
}
