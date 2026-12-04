"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { CheckIcon } from "@/components/ui/icons";
import { authRoute, roleContext } from "@/features/auth/auth-config";
import {
  type FieldErrors,
  hasErrors,
  isValidIdentifier,
  validateLogin,
  validateOtp,
  validateResetPassword,
  validateRoleSignup,
  validateSignup,
} from "@/features/auth/auth-validation";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthShell,
  AuthSuccess,
  OTPInput,
  PasswordField,
  RoleContextBanner,
  TermsConsent,
} from "@/features/auth/components/auth-components";
import { QuickAuth } from "@/features/auth/components/quick-auth";
import { customerDestinationAfterAuth } from "@/services/auth-routing";
import { FirebaseAuthError, firebaseAuthService } from "@/services/firebase-auth-service";
import { mockAuthService } from "@/services/mock-auth-service";
import { useAuthSession } from "@/state/auth-session";
import type { AuthenticationStatus, MerchantBusinessType, UserRole } from "@/types/auth";

export type AuthView = "login" | "signup" | "verify" | "forgot" | "reset";

interface FormValues {
  name: string;
  identifier: string;
  password: string;
  confirmPassword: string;
  businessName: string;
  businessType: MerchantBusinessType;
  invitationCode: string;
  acceptedTerms: boolean;
  rememberMe: boolean;
  code: string;
}

const initialValues: FormValues = {
  name: "",
  identifier: "",
  password: "",
  confirmPassword: "",
  businessName: "",
  businessType: "RESTAURANT",
  invitationCode: "",
  acceptedTerms: false,
  rememberMe: false,
  code: "",
};

export function AuthExperience({
  view,
  accountRole,
  method,
  continueAsPartner = false,
}: {
  view: AuthView;
  accountRole: UserRole;
  method?: string;
  continueAsPartner?: boolean;
}) {
  if (accountRole === "CUSTOMER" && (view === "login" || view === "signup")) {
    return <QuickAuth initialMethod={method} mode={view} />;
  }
  if (accountRole === "CUSTOMER" && view === "verify") {
    return method === "phone" ? <FirebasePhoneVerification /> : <FirebaseEmailVerification />;
  }
  if (accountRole === "CUSTOMER" && (view === "forgot" || view === "reset")) {
    return <FirebasePasswordRecovery view={view} actionCode={method} />;
  }

  return (
    <RoleAuthExperience
      accountRole={accountRole}
      continueAsPartner={continueAsPartner}
      method={method}
      view={view}
    />
  );
}

function FirebasePhoneVerification() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success">("idle");
  const [destination, setDestination] = useState("/");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (code.length !== 6) {
      setError("Enter the 6-digit verification code.");
      return;
    }
    setStatus("submitting");
    try {
      await firebaseAuthService.verifyPhoneOtp(code);
      try {
        await firebaseAuthService.syncApplicationIdentity();
      } catch {
        // Firebase authentication succeeded; the account API can recover on
        // the destination page without trapping the customer on verification.
      }
      setDestination(await customerDestinationAfterAuth());
      setStatus("success");
    } catch (verificationError) {
      setStatus("idle");
      const errorMessage = verificationError instanceof Error ? verificationError.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : verificationError instanceof Error
          ? verificationError.message
          : "The code could not be verified.",
      );
    }
  }

  if (status === "success") {
    return (
      <AuthShell>
        <AuthCard>
          <AuthSuccess title="Contact verified">
            Your mobile number is verified. You can continue to your account.
          </AuthSuccess>
          <button
            className="button button--primary auth-submit"
            onClick={() => router.push(destination)}
            type="button"
          >
            Continue browsing
          </button>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <div className="auth-heading">
          <p className="eyebrow">One more step</p>
          <h1>Verify your mobile number</h1>
          <p>Enter the one-time code sent to your mobile number.</p>
        </div>
        {error ? <AuthError>{error}</AuthError> : null}
        <form className="auth-form" onSubmit={submit} noValidate>
          <OTPInput error={error} onChange={setCode} value={code} />
          <button
            className="button button--primary auth-submit"
            disabled={status === "submitting"}
            type="submit"
          >
            {status === "submitting" ? "Verifying…" : "Verify code"}
          </button>
          <Link className="auth-switch" href="/login?method=phone">
            Change number
          </Link>
        </form>
      </AuthCard>
    </AuthShell>
  );
}

function FirebaseEmailVerification() {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function resend() {
    try {
      const user = firebaseAuthService.currentUser();
      if (!user) throw new Error("Sign in again to request a verification email.");
      await firebaseAuthService.sendEmailVerification();
      setSent(true);
    } catch (verificationError) {
      const errorMessage = verificationError instanceof Error ? verificationError.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : verificationError instanceof Error
          ? verificationError.message
          : "We could not send the email.",
      );
    }
  }
  return (
    <AuthShell>
      <AuthCard>
        <div className="auth-heading">
          <p className="eyebrow">One more step</p>
          <h1>Verify your email</h1>
          <p>Check your inbox for the verification link sent after account creation.</p>
        </div>
        {error ? <AuthError>{error}</AuthError> : null}
        {sent ? (
          <AuthSuccess
            action={
              <button className="button button--secondary auth-verification-resend" onClick={resend} type="button">
                Resend verification email
              </button>
            }
            title="Verification email sent"
          >
            Check your inbox and follow the link.
          </AuthSuccess>
        ) : null}
        {!sent ? <button className="button button--primary auth-submit" onClick={resend} type="button">Send verification email</button> : null}
      </AuthCard>
    </AuthShell>
  );
}

function FirebasePasswordRecovery({
  view,
  actionCode,
}: {
  view: "forgot" | "reset";
  actionCode?: string;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      if (view === "forgot") {
        await firebaseAuthService.resetPassword(email);
      } else {
        if (!actionCode) throw new Error("Use the password reset link from your email.");
        await firebaseAuthService.confirmPasswordReset(actionCode, password);
      }
      setComplete(true);
    } catch (recoveryError) {
      const errorMessage = recoveryError instanceof Error ? recoveryError.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : recoveryError instanceof Error
          ? recoveryError.message
          : "We could not complete recovery.",
      );
    }
  }
  return (
    <AuthShell>
      <AuthCard>
        <div className="auth-heading">
          <p className="eyebrow">Account recovery</p>
          <h1>{view === "forgot" ? "Forgot your password?" : "Choose a new password"}</h1>
          <p>
            {view === "forgot"
              ? "We will send a secure reset link to your email."
              : "Set a new password from your secure reset link."}
          </p>
        </div>
        {error ? <AuthError>{error}</AuthError> : null}
        {complete ? (
          <AuthSuccess title={view === "forgot" ? "Reset email sent" : "Password updated"}>
            {view === "forgot"
              ? "Check your inbox for the secure reset link."
              : "You can now sign in with your new password."}
          </AuthSuccess>
        ) : (
          <form className="auth-form" onSubmit={submit} noValidate>
            {view === "forgot" ? (
              <AuthField
                label="Email address"
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                value={email}
              />
            ) : (
              <PasswordField
                label="New password"
                onChange={(event) => setPassword(event.target.value)}
                value={password}
              />
            )}
            <button className="button button--primary auth-submit" type="submit">
              Continue
            </button>
          </form>
        )}
        <Link className="auth-switch" href="/login">
          Back to sign in
        </Link>
        {complete ? (
          <button
            className="button auth-submit"
            onClick={() => router.push("/login")}
            type="button"
          >
            Sign in
          </button>
        ) : null}
      </AuthCard>
    </AuthShell>
  );
}

function RoleAuthExperience({
  view,
  accountRole,
  method,
  continueAsPartner = false,
}: {
  view: AuthView;
  accountRole: UserRole;
  method?: string;
  continueAsPartner?: boolean;
}) {
  const router = useRouter();
  const { setRole } = useAuthSession();
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<AuthenticationStatus>("idle");
  const [serviceError, setServiceError] = useState("");
  const [existingAccount, setExistingAccount] = useState(false);
  const [countdown, setCountdown] = useState(30);
  const [resendMessage, setResendMessage] = useState("");
  const role = accountRole;
  const destination =
    role === "MERCHANT"
      ? "/partner"
      : role === "ADMIN"
        ? "/admin/approvals"
        : role === "DELIVERY_PARTNER"
          ? "/delivery/onboarding"
          : "/";
  const usesFirebaseIdentity =
    role === "MERCHANT" || role === "ADMIN" || role === "DELIVERY_PARTNER";
  const hasAuthenticatedSession = usesFirebaseIdentity;
  const context = roleContext[role];

  useEffect(() => {
    if (view !== "login" || status !== "success" || !hasAuthenticatedSession) return;
    router.replace(destination);
  }, [destination, hasAuthenticatedSession, router, status, view]);

  useEffect(() => {
    if (view !== "verify" || countdown <= 0) return;
    const timer = window.setInterval(
      () => setCountdown((current) => Math.max(0, current - 1)),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [countdown, view]);

  function update<K extends keyof FormValues>(key: K, value: FormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    setServiceError("");
    setExistingAccount(false);
  }

  async function submitLogin(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateLogin(values);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    if (usesFirebaseIdentity && !values.identifier.includes("@")) {
      setErrors({
        identifier: `${role === "ADMIN" ? "Platform Admin" : role === "DELIVERY_PARTNER" ? "Delivery Partner" : "Restaurant Partner"} sign-in currently requires an email address.`,
      });
      return;
    }
    setStatus("submitting");
    if (usesFirebaseIdentity) {
      try {
        await firebaseAuthService.signInWithEmail(values.identifier, values.password);
        const identity = await firebaseAuthService.syncApplicationIdentity();
        const userRole = (identity.user as { role?: string } | null)?.role;
        if (role === "MERCHANT" && continueAsPartner && userRole === "CUSTOMER") {
          await firebaseAuthService.registerRestaurantPartner();
          setRole("MERCHANT");
          setStatus("success");
          return;
        }
        if (role === "DELIVERY_PARTNER" && userRole === "CUSTOMER") {
          await firebaseAuthService.registerDeliveryPartner();
          setRole("DELIVERY_PARTNER");
          setStatus("success");
          return;
        }
        if (userRole) setRole(userRole as UserRole);
        if (userRole !== role) {
          await firebaseAuthService.signOut();
          throw new Error(
            `This account does not have ${role === "ADMIN" ? "Platform Admin" : role === "DELIVERY_PARTNER" ? "Delivery Partner" : "Restaurant Partner"} access.`,
          );
        }
        setStatus("success");
      } catch (error) {
        setStatus("error");
        const errorMessage = error instanceof Error ? error.message : "";
        const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
          errorMessage.includes("account service is unavailable") ||
          errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
        setServiceError(
          isServiceUnavailable
            ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
            : error instanceof Error
            ? error.message
            : `${role === "ADMIN" ? "Platform Admin" : role === "DELIVERY_PARTNER" ? "Delivery Partner" : "Restaurant Partner"} sign-in failed.`,
        );
      }
      return;
    }
    const result = await mockAuthService.login({
      identifier: values.identifier,
      password: values.password,
      rememberMe: values.rememberMe,
      role,
    });
    if (!result.ok) {
      setStatus("error");
      setServiceError(result.error.message);
      return;
    }
    setStatus("success");
  }

  async function submitSignup(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateSignup(values);
    if (role === "MERCHANT" || role === "WORKER" || role === "DELIVERY_PARTNER") {
      Object.assign(
        nextErrors,
        validateRoleSignup({
          role,
          businessName: values.businessName,
          businessType: values.businessType,
          invitationCode: values.invitationCode,
        }),
      );
    }
    if (role === "MERCHANT" && !values.identifier.includes("@")) {
      nextErrors.identifier =
        "Restaurant Partner registration currently requires an email address.";
    }
    if (role === "DELIVERY_PARTNER" && !values.identifier.includes("@")) {
      nextErrors.identifier =
        "Delivery Partner registration currently requires an email address.";
    }
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setStatus("submitting");
    const identifierIsEmail = values.identifier.includes("@");
    if (role === "MERCHANT") {
      try {
        await firebaseAuthService.signUpWithEmail(values.identifier, values.password, values.name);
        await firebaseAuthService.registerRestaurantPartner();
        setStatus("success");
      } catch (error) {
        setStatus("error");
        setExistingAccount(error instanceof FirebaseAuthError && error.code === "EMAIL_EXISTS");
        setServiceError(
          error instanceof Error ? error.message : "Restaurant Partner registration failed.",
        );
      }
      return;
    }
    if (role === "DELIVERY_PARTNER") {
      try {
        await firebaseAuthService.signUpWithEmail(values.identifier, values.password, values.name);
        await firebaseAuthService.registerDeliveryPartner();
        setRole("DELIVERY_PARTNER");
        setStatus("success");
      } catch (error) {
        setStatus("error");
        setExistingAccount(error instanceof FirebaseAuthError && error.code === "EMAIL_EXISTS");
        setServiceError(
          error instanceof Error ? error.message : "Delivery Partner registration failed.",
        );
      }
      return;
    }
    const result = await mockAuthService.signup({
      role: role === "ADMIN" ? "CUSTOMER" : role,
      name: values.name,
      email: identifierIsEmail ? values.identifier : undefined,
      phone: identifierIsEmail ? undefined : values.identifier,
      password: values.password,
      businessName: undefined,
      businessType: undefined,
      invitationCode: role === "WORKER" ? values.invitationCode : undefined,
      acceptedTerms: values.acceptedTerms,
    });
    if (!result.ok) {
      setStatus("error");
      setServiceError(result.error.message);
      return;
    }
    setStatus("verification_required");
    router.push(authRoute("verify", role));
  }

  async function submitForgot(event: FormEvent) {
    event.preventDefault();
    const nextErrors: FieldErrors = isValidIdentifier(values.identifier)
      ? {}
      : { identifier: "Enter a valid email or mobile number." };
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setStatus("submitting");
    const result = await mockAuthService.requestPasswordReset({ identifier: values.identifier });
    if (!result.ok) {
      setStatus("error");
      setServiceError(result.error.message);
      return;
    }
    setStatus("verification_required");
  }

  async function submitReset(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateResetPassword(values);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setStatus("submitting");
    const result = await mockAuthService.resetPassword({ password: values.password });
    setStatus(result.ok ? "success" : "error");
    if (!result.ok) setServiceError(result.error.message);
  }

  async function submitVerification(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateOtp(values.code);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    setStatus("submitting");
    const result = await mockAuthService.verifyChallenge({ code: values.code, role });
    if (!result.ok) {
      setStatus("error");
      setServiceError(result.error.message);
      return;
    }
    setStatus("success");
  }

  async function resend() {
    setResendMessage("");
    const result = await mockAuthService.resendChallenge(role);
    if (result.ok) {
      setCountdown(result.data.expiresInSeconds);
      setResendMessage("A new mock code is ready. Use 123456.");
      setServiceError("");
    }
  }

  if (status === "success") {
    const authenticatedRoleLabel =
      role === "ADMIN"
        ? "Platform Admin"
        : role === "DELIVERY_PARTNER"
          ? "Delivery Partner"
          : "Restaurant Partner";
    const title =
      view === "reset"
        ? "Password updated"
        : view === "verify"
          ? "Contact verified"
          : "Welcome back";
    const deliveryVerification = role === "DELIVERY_PARTNER" && view === "verify";
    return (
      <AuthShell>
        <AuthCard>
          <AuthSuccess title={title}>
            {hasAuthenticatedSession
              ? `Your authenticated ${authenticatedRoleLabel} session is ready.`
              : deliveryVerification
                ? "Your delivery partner details are verified. Sign in with your provisioned account to open the delivery dashboard."
                : "This role is still using the frontend-only authentication foundation."}
          </AuthSuccess>
          {hasAuthenticatedSession ? (
            <Link className="button button--primary auth-primary-link" href={destination}>
              Open{" "}
              {role === "ADMIN" ? "Platform Admin approvals" : `${authenticatedRoleLabel} platform`}
            </Link>
          ) : deliveryVerification ? (
            <Link className="button button--primary auth-primary-link" href={authRoute("login", role)}>
              Sign in to open dashboard
            </Link>
          ) : null}
        </AuthCard>
      </AuthShell>
    );
  }

  if (view === "signup" && role === "ADMIN") {
    return (
      <AuthShell>
        <AuthCard>
          <div className="auth-heading">
            <p className="eyebrow">Private access</p>
            <h1>Administrator registration is not public.</h1>
            <p>
              Administrative accounts will be provisioned through a controlled backend workflow.
            </p>
          </div>
          <RoleContextBanner eyebrow={context.eyebrow} detail={context.detail} />
          <Link className="button button--primary auth-primary-link" href="/login?role=admin">
            Go to admin sign in
          </Link>
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard className={view === "signup" ? "auth-card--signup" : ""}>
        <div className="auth-heading">
          <p className="eyebrow">
            {view === "forgot"
              ? "Account recovery"
              : view === "reset"
                ? "Secure reset"
                : view === "verify"
                  ? "One more step"
                  : context.eyebrow}
          </p>
          <h1>
            {view === "login"
              ? role === "CUSTOMER"
                ? "Welcome back"
                : role === "MERCHANT"
                ? "Welcome back to your restaurant"
                : role === "ADMIN"
                ? "Platform Admin sign-in"
                : role === "DELIVERY_PARTNER"
                ? "Delivery partner sign-in"
                : context.title
              : view === "signup"
                ? role === "CUSTOMER"
                  ? "Create your account"
                  : context.title
                : view === "verify"
                  ? "Verify your contact"
                  : view === "forgot"
                    ? "Forgot your password?"
                    : "Choose a new password"}
          </h1>
          <p>
            {view === "login"
              ? role === "MERCHANT"
                ? "Sign in to manage your restaurant profile, publication, and menu."
                : role === "ADMIN"
                ? "Sign in to access platform administration tools."
                : role === "DELIVERY_PARTNER"
                ? "Sign in to manage deliveries and earnings."
                : "Sign in to continue with your saved favourites and order history."
              : view === "signup"
                ? "Start with the essentials. Detailed onboarding comes later."
                : view === "verify"
                  ? "Enter the mock code sent to your contact method. For this demo, use 123456."
                  : view === "forgot"
                    ? "Enter the email or mobile number connected to your account."
                    : "Use a strong password you do not use elsewhere."}
          </p>
        </div>

        {role !== "CUSTOMER" && (view === "login" || view === "signup") ? (
          <RoleContextBanner eyebrow={context.eyebrow} detail={context.detail} />
        ) : null}
        {serviceError ? <AuthError>{serviceError}</AuthError> : null}
        {existingAccount && view === "signup" && role === "MERCHANT" ? (
          <Link
            className="button button--primary auth-primary-link"
            href={`${authRoute("login", role)}&continue=partner`}
          >
            Sign in and continue partner setup
          </Link>
        ) : null}

        {view === "login" ? (
          <form className="auth-form" onSubmit={submitLogin} noValidate>
            <AuthField
              autoComplete="username"
              error={errors.identifier}
              label="Email or mobile number"
              onChange={(event) => update("identifier", event.target.value)}
              placeholder="you@example.com"
              value={values.identifier}
            />
            <PasswordField
              autoComplete="current-password"
              error={errors.password}
              label="Password"
              onChange={(event) => update("password", event.target.value)}
              value={values.password}
            />
            <div className="auth-form__row">
              <label className="remember-control">
                <input
                  checked={values.rememberMe}
                  onChange={(event) => update("rememberMe", event.target.checked)}
                  type="checkbox"
                />
                Remember me on this device
              </label>
              <Link href="/forgot-password">Forgot password?</Link>
            </div>
            <button
              className="button button--primary auth-submit"
              disabled={status === "submitting"}
              type="submit"
            >
              {status === "submitting" ? "Signing in…" : "Sign in"}
            </button>
          </form>
        ) : null}

        {view === "signup" ? (
          <form className="auth-form" onSubmit={submitSignup} noValidate>
            <AuthField
              autoComplete="name"
              error={errors.name}
              label={role === "MERCHANT" ? "Owner name" : "Full name"}
              onChange={(event) => update("name", event.target.value)}
              value={values.name}
            />
            {role === "MERCHANT" ? (
              <>
                <AuthField
                  error={errors.businessName}
                  label="Business name"
                  onChange={(event) => update("businessName", event.target.value)}
                  value={values.businessName}
                />
                <label className="auth-field" htmlFor="business-type">
                  <span>Business type</span>
                  <select
                    id="business-type"
                    onChange={(event) =>
                      update("businessType", event.target.value as MerchantBusinessType)
                    }
                    value={values.businessType}
                  >
                    <option value="RESTAURANT">Restaurant</option>
                    <option value="HOTEL">Hotel</option>
                  </select>
                </label>
              </>
            ) : null}
            {role === "WORKER" ? (
              <AuthField
                autoComplete="off"
                error={errors.invitationCode}
                label="Merchant invitation code"
                onChange={(event) => update("invitationCode", event.target.value)}
                value={values.invitationCode}
              />
            ) : null}
            <AuthField
              autoComplete="username"
              error={errors.identifier}
              label="Email or mobile number"
              onChange={(event) => update("identifier", event.target.value)}
              value={values.identifier}
            />
            <PasswordField
              autoComplete="new-password"
              error={errors.password}
              hint="At least 8 characters"
              label="Password"
              onChange={(event) => update("password", event.target.value)}
              value={values.password}
            />
            <PasswordField
              autoComplete="new-password"
              error={errors.confirmPassword}
              label="Confirm password"
              onChange={(event) => update("confirmPassword", event.target.value)}
              revealLabel="confirmation password"
              value={values.confirmPassword}
            />
            <TermsConsent
              checked={values.acceptedTerms}
              error={errors.acceptedTerms}
              onChange={(checked) => update("acceptedTerms", checked)}
            />
            <button
              className="button button--primary auth-submit"
              disabled={status === "submitting"}
              type="submit"
            >
              {status === "submitting"
                ? "Creating account…"
                : role === "MERCHANT"
                  ? "Start partner registration"
                  : role === "WORKER"
                    ? "Continue with invitation"
                    : role === "DELIVERY_PARTNER"
                      ? "Start delivery partner registration"
                      : "Create account"}
            </button>
          </form>
        ) : null}

        {view === "forgot" ? (
          status === "verification_required" ? (
            <div className="auth-inline-success" role="status">
              <CheckIcon />
              <div>
                <strong>Reset request created</strong>
                <p>The mock recovery request succeeded. No email or SMS was sent.</p>
              </div>
              <Link className="button button--primary" href="/reset-password">
                Continue to reset
              </Link>
            </div>
          ) : (
            <form className="auth-form" onSubmit={submitForgot} noValidate>
              <AuthField
                autoComplete="username"
                error={errors.identifier}
                label="Email or mobile number"
                onChange={(event) => update("identifier", event.target.value)}
                value={values.identifier}
              />
              <button
                className="button button--primary auth-submit"
                disabled={status === "submitting"}
                type="submit"
              >
                {status === "submitting" ? "Checking…" : "Continue"}
              </button>
            </form>
          )
        ) : null}

        {view === "reset" ? (
          <form className="auth-form" onSubmit={submitReset} noValidate>
            <PasswordField
              autoComplete="new-password"
              error={errors.password}
              hint="At least 8 characters, one uppercase letter and one number"
              label="New password"
              onChange={(event) => update("password", event.target.value)}
              value={values.password}
            />
            <PasswordField
              autoComplete="new-password"
              error={errors.confirmPassword}
              label="Confirm new password"
              onChange={(event) => update("confirmPassword", event.target.value)}
              value={values.confirmPassword}
            />
            <button
              className="button button--primary auth-submit"
              disabled={status === "submitting"}
              type="submit"
            >
              {status === "submitting" ? "Updating…" : "Update password"}
            </button>
          </form>
        ) : null}

        {view === "verify" ? (
          <form className="auth-form" onSubmit={submitVerification} noValidate>
            <OTPInput
              error={errors.code}
              onChange={(code) => update("code", code)}
              value={values.code}
            />
            <button
              className="button button--primary auth-submit"
              disabled={status === "submitting"}
              type="submit"
            >
              {status === "submitting" ? "Verifying…" : "Verify code"}
            </button>
            <div className="otp-actions">
              <button disabled={countdown > 0} onClick={resend} type="button">
                {countdown > 0 ? `Resend in ${countdown}s` : "Resend code"}
              </button>
              <Link href={method === "phone" ? "/login?method=phone" : authRoute("signup", role)}>
                {method === "phone" ? "Change number" : "Change email or mobile"}
              </Link>
            </div>
            {resendMessage ? (
              <p className="auth-note" role="status">
                {resendMessage}
              </p>
            ) : null}
          </form>
        ) : null}

        {view === "login" ? (
          <>
            <p className="auth-switch">
              {role === "CUSTOMER"
        ? "New to Mealora? "
                : role === "MERCHANT"
                ? "New restaurant? "
                : role === "ADMIN"
                ? "Need admin access? "
                : "New delivery partner? "}
              <Link href={authRoute("signup", role)}>
                {role === "CUSTOMER"
                  ? "Create an account"
                  : role === "MERCHANT"
                  ? "Register your restaurant"
                  : role === "ADMIN"
                  ? "Contact platform team"
                  : "Join as delivery partner"}
              </Link>
            </p>
            {role !== "CUSTOMER" ? <RoleLinks currentRole={role} /> : null}
          </>
        ) : null}
        {view === "signup" ? (
          <>
            <p className="auth-switch">
              {role === "CUSTOMER"
                ? "Already have an account? "
                : role === "MERCHANT"
                ? "Already registered? "
                : role === "ADMIN"
                ? "Have admin access? "
                : "Already a delivery partner? "}
              <Link href={authRoute("login", role)}>Sign in</Link>
            </p>
            {role !== "CUSTOMER" ? <RoleLinks currentRole={role} signup /> : null}
          </>
        ) : null}
        {view === "forgot" || view === "reset" ? (
          <p className="auth-switch">
            <Link href="/login">Back to sign in</Link>
          </p>
        ) : null}
      </AuthCard>
    </AuthShell>
  );
}

function RoleLinks({ currentRole, signup = false }: { currentRole: UserRole; signup?: boolean }) {
  const links: Array<{ role: UserRole; label: string }> = [
    { role: "CUSTOMER", label: "Customer" },
    { role: "MERCHANT", label: "Restaurant Partner" },
    { role: "DELIVERY_PARTNER", label: "Delivery partner" },
    ...(!signup ? [{ role: "ADMIN" as const, label: "Admin" }] : []),
  ];

  const isAdminOrMerchant = currentRole === "ADMIN" || currentRole === "MERCHANT";
  const otherRoles = links.filter(
    (item) => item.role !== currentRole && !(currentRole === "MERCHANT" && item.role === "WORKER"),
  );

  return (
    <nav aria-label="Other account access" className="role-links">
      <span>{isAdminOrMerchant ? "Switch account type" : "Other account access"}</span>
      <div>
        {otherRoles.map((item) => (
          <Link
            href={authRoute(signup ? "signup" : "login", item.role)}
            key={item.role}
            className="role-switch-link"
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
