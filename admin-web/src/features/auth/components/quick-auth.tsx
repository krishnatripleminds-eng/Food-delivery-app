"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { AppleIcon, ArrowRightIcon, GoogleIcon, MailIcon } from "@/components/ui/icons";
import { isValidEmail, isValidPhone, validateLogin } from "@/features/auth/auth-validation";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthShell,
  PasswordField,
} from "@/features/auth/components/auth-components";
import { customerDestinationAfterAuth } from "@/services/auth-routing";
import { FirebaseAuthError, firebaseAuthService } from "@/services/firebase-auth-service";
import type { AuthProvider } from "@/types/auth";

type QuickStage = "CHOICE" | "PHONE" | "EMAIL" | "EMAIL_PASSWORD";

export function QuickAuth({
  mode,
  initialMethod,
}: {
  mode: "login" | "signup";
  initialMethod?: string;
}) {
  const router = useRouter();
  const [stage, setStage] = useState<QuickStage>(
    initialMethod === "phone" ? "PHONE" : initialMethod === "email" ? "EMAIL" : "CHOICE",
  );
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState<AuthProvider | null>(null);
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");
  const recaptchaContainer = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  async function destinationAfterAuth() {
    // Checkout sign-in is a continuation, not a completed customer journey.
    // Preserve that destination so a successful sign-in does not strand the
    // customer on the home page with their cart still waiting.
    if (new URLSearchParams(window.location.search).get("continue") === "checkout") {
      return "/checkout";
    }
    return customerDestinationAfterAuth();
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const redirectPending = window.localStorage.getItem(
          "food-delivery.google-redirect-pending",
        );
        const user = await firebaseAuthService.consumeGoogleRedirectResult();
        if (!user) {
          if (redirectPending === "1" && active) {
            window.localStorage.removeItem("food-delivery.google-redirect-pending");
            setError("Google sign-in did not complete. Please choose an account and try again.");
          }
          return;
        }
        window.localStorage.removeItem("food-delivery.google-redirect-pending");
        setLoading("GOOGLE");
        try {
          await firebaseAuthService.syncApplicationIdentity();
        } catch {
          // Firebase authentication is complete; API identity sync can retry later.
        }
        if (active) router.replace(await destinationAfterAuth());
      } catch (redirectError) {
        if (active) {
          setError(
            redirectError instanceof Error
              ? redirectError.message
              : "We could not complete sign-in.",
          );
        }
      } finally {
        if (active) setLoading(null);
      }
    })();
    return () => {
      active = false;
    };
  }, [router.replace]);

  async function providerSignIn(provider: "GOOGLE" | "APPLE" | "PASSKEY") {
    setError("");
    setLoading(provider);
    try {
      if (provider !== "GOOGLE") {
        throw new FirebaseAuthError("UNKNOWN", "This sign-in method is not available yet.");
      }
      const user = await firebaseAuthService.signInWithGoogle();
      if (!user) return;
      try {
        await firebaseAuthService.syncApplicationIdentity();
      } catch {
        // Firebase authentication is complete; API identity sync can retry later.
      }
      router.replace(await destinationAfterAuth());
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : error instanceof Error
          ? error.message
          : "We could not complete sign-in.",
      );
    } finally {
      setLoading(null);
    }
  }

  async function continuePhone(event: FormEvent) {
    event.preventDefault();
    if (!isValidPhone(`+91 ${identifier}`)) {
      setFieldError("Enter a valid 10-digit mobile number.");
      return;
    }
    setLoading("PHONE_OTP");
    try {
      if (!recaptchaContainer.current) throw new Error("Phone verification is unavailable.");
      await firebaseAuthService.sendPhoneOtp(
        `+91${identifier.replace(/\D/g, "")}`,
        recaptchaContainer.current,
      );
      router.push("/verify?role=customer&method=phone");
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : error instanceof Error
          ? error.message
          : "We could not send the verification code.",
      );
    } finally {
      setLoading(null);
    }
  }

  async function continueEmail(event: FormEvent) {
    event.preventDefault();
    if (stage === "EMAIL") {
      if (!isValidEmail(identifier)) {
        setFieldError("Enter a valid email address.");
        return;
      }
      setFieldError("");
      setStage("EMAIL_PASSWORD");
      return;
    }
    const errors = validateLogin({ identifier, password });
    if (errors.password) {
      setFieldError(errors.password);
      return;
    }
    setLoading("EMAIL_PASSWORD");
    try {
      if (mode === "signup") {
        await firebaseAuthService.signUpWithEmail(identifier, password);
      } else {
        await firebaseAuthService.signInWithEmail(identifier, password);
      }
      // Firebase is the authentication authority. If the application API is
      // briefly unavailable, keep the authenticated session and continue to
      // the customer surface; protected account data can retry on arrival.
      try {
        await firebaseAuthService.syncApplicationIdentity();
      } catch {
        // The destination and account page both handle an unavailable API.
      }
      router.replace(await destinationAfterAuth());
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "";
      const isServiceUnavailable = errorMessage.includes("account service is unavailable") ||
        errorMessage.includes("NETWORK_ERROR") && errorMessage.includes("account service");
      setError(
        isServiceUnavailable
          ? "Unable to reach the account service. Please check your connection and try again. If the problem persists, the service may be temporarily unavailable."
          : error instanceof Error
          ? error.message
          : "We could not complete authentication.",
      );
    } finally {
      setLoading(null);
    }
  }

  function choose(nextStage: QuickStage) {
    setStage(nextStage);
    setIdentifier("");
    setPassword("");
    setError("");
    setFieldError("");
  }

  const containerVariants = {
    initial: { opacity: 0, y: 20 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -20 },
  };

  const itemVariants = {
    initial: { opacity: 0, x: -20 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: 20 },
  };

  return (
    <AuthShell>
      <AuthCard>
        <motion.div
          className="auth-heading auth-heading--quick"
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <motion.p className="eyebrow" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
            Fast, secure account access
          </motion.p>
          <motion.h1
            className={mode === "signup" ? undefined : "auth-heading__welcome"}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
          {mode === "signup" ? "Join Mealora" : "Welcome back!"}
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
            {mode === "signup"
              ? "Start in seconds and complete only the profile details we still need."
              : "Choose the quickest way to continue to your favourites and orders."}
          </motion.p>
        </motion.div>

        <motion.span
          className="mock-provider-note"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          Secure sign-in provided by Firebase
        </motion.span>

        <AnimatePresence mode="wait">
          {error ? (
            <AuthError key="error">{error}</AuthError>
          ) : null}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          {stage === "CHOICE" ? (
            <motion.div
              key="choice"
              className="quick-auth"
              variants={containerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <motion.form
                className="auth-reference-form"
                onSubmit={continuePhone}
                noValidate
                variants={itemVariants}
              >
                <label className="auth-reference-field" htmlFor="reference-mobile">
                  <span>Mobile number</span>
                  <input
                    autoComplete="tel-national"
                    id="reference-mobile"
                    inputMode="numeric"
                    maxLength={10}
                    onChange={(event) => {
                      setIdentifier(event.target.value.replace(/\D/g, ""));
                      setFieldError("");
                    }}
                    placeholder="98765 43210"
                    type="tel"
                    value={identifier}
                  />
                </label>
                <motion.button
                  className="auth-reference-submit"
                  disabled={loading !== null}
                  type="submit"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                >
                  {loading ? "Sending code…" : "Continue"}
                </motion.button>
                {fieldError ? <small className="auth-field__message" role="alert">{fieldError}</small> : null}
              </motion.form>
              <button className="auth-reference-mobile" onClick={() => choose("EMAIL")} type="button">
                Use email and password instead
              </button>
              <motion.form
                className="phone-choice"
                onSubmit={continuePhone}
                noValidate
                variants={itemVariants}
              >
                <motion.label className="phone-choice__field" htmlFor="quick-mobile-number" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, delay: 0.1 }}>
                  <span>+91</span>
                  <motion.input
                    autoComplete="tel-national"
                    id="quick-mobile-number"
                    inputMode="numeric"
                    maxLength={10}
                    onChange={(event) => {
                      setIdentifier(event.target.value.replace(/\D/g, ""));
                      setFieldError("");
                    }}
                    placeholder="Mobile number"
                    value={identifier}
                    whileFocus={{ scale: 1.01 }}
                  />
                </motion.label>
                <motion.button
                  aria-label="Send mobile verification code"
                  className="phone-choice__submit"
                  type="submit"
                  whileHover={{ scale: 1.05, rotate: 3 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <ArrowRightIcon />
                </motion.button>
                <div aria-hidden="true" id="auth-recaptcha-container" ref={recaptchaContainer} />
              </motion.form>
              {fieldError ? (
                <motion.p
                  className="auth-field__message"
                  role="alert"
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  {fieldError}
                </motion.p>
              ) : null}
              <motion.fieldset
                className="quick-auth-provider-icons"
                variants={containerVariants}
              >
                <legend className="sr-only">Other sign-in methods</legend>
                <motion.button
                  aria-label="Continue with Google"
                  className="provider-icon-button"
                  disabled={loading !== null}
                  onClick={() => providerSignIn("GOOGLE")}
                  type="button"
                  whileHover={{ y: -3, boxShadow: "0 12px 24px rgba(27, 196, 119, 0.25)" }}
                  whileTap={{ scale: 0.95 }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.2 }}
                >
                  <GoogleIcon />
                </motion.button>
                <motion.button
                  aria-label="Continue with Apple"
                  className="provider-icon-button"
                  disabled={loading !== null}
                  onClick={() => providerSignIn("APPLE")}
                  type="button"
                  whileHover={{ y: -3, boxShadow: "0 12px 24px rgba(27, 196, 119, 0.25)" }}
                  whileTap={{ scale: 0.95 }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.25 }}
                >
                  <AppleIcon />
                </motion.button>
                <motion.button
                  aria-label="Continue with email"
                  className="provider-icon-button"
                  onClick={() => choose("EMAIL")}
                  type="button"
                  whileHover={{ y: -3, boxShadow: "0 12px 24px rgba(27, 196, 119, 0.25)" }}
                  whileTap={{ scale: 0.95 }}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.3 }}
                >
                  <MailIcon />
                </motion.button>
              </motion.fieldset>
            </motion.div>
          ) : null}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          {stage === "PHONE" ? (
            <motion.form
              key="phone"
              className="auth-form quick-method"
              onSubmit={continuePhone}
              noValidate
              variants={containerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <motion.button
                className="auth-back-button"
                onClick={() => choose("CHOICE")}
                type="button"
                whileHover={{ x: -4 }}
                whileTap={{ scale: 0.98 }}
              >
                ← All sign-in options
              </motion.button>
              <motion.div
                variants={itemVariants}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <h2>Continue with mobile</h2>
                <p>We will send a one-time verification code to your mobile number.</p>
              </motion.div>
              <motion.label
                className={`auth-field${fieldError ? " auth-field--error" : ""}`}
                htmlFor="mobile-number"
                variants={itemVariants}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.15 }}
              >
                <span>Mobile number</span>
                <span className="phone-control">
                  <span>+91</span>
                  <motion.input
                    autoComplete="tel-national"
                    id="mobile-number"
                    inputMode="numeric"
                    maxLength={10}
                    onChange={(event) => {
                      setIdentifier(event.target.value.replace(/\D/g, ""));
                      setFieldError("");
                    }}
                    placeholder="98765 43210"
                    value={identifier}
                    whileFocus={{ scale: 1.01 }}
                  />
                </span>
                {fieldError ? <motion.small role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }}>{fieldError}</motion.small> : null}
              </motion.label>
              <motion.button
                className="button button--primary auth-submit"
                disabled={loading === "PHONE_OTP"}
                type="submit"
                whileHover={{ y: -2, boxShadow: "0 16px 32px rgba(27, 196, 119, 0.35)" }}
                whileTap={{ scale: 0.98 }}
                variants={itemVariants}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.2 }}
              >
                {loading === "PHONE_OTP" ? "Preparing code…" : "Continue"}
              </motion.button>
              <div aria-hidden="true" id="auth-recaptcha-container" ref={recaptchaContainer} />
            </motion.form>
          ) : null}
        </AnimatePresence>

        <AnimatePresence mode="wait" initial={false}>
          {stage === "EMAIL" || stage === "EMAIL_PASSWORD" ? (
            <motion.form
              key={stage}
              className="auth-form quick-method"
              onSubmit={continueEmail}
              noValidate
              variants={containerVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <motion.button
                className="auth-back-button"
                onClick={() => choose("CHOICE")}
                type="button"
                whileHover={{ x: -4 }}
                whileTap={{ scale: 0.98 }}
              >
                ← All sign-in options
              </motion.button>
              <motion.div
                variants={itemVariants}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.1 }}
              >
                <h2>Continue with email</h2>
                <p>
                  {stage === "EMAIL"
                    ? "Enter your email first. We will ask for a password only when appropriate."
                    : `Continue as ${identifier}`}
                </p>
              </motion.div>
              {stage === "EMAIL" ? (
                <motion.div variants={itemVariants} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
                  <AuthField
                    autoComplete="email"
                    error={fieldError}
                    label="Email address"
                    onChange={(event) => {
                      setIdentifier(event.target.value);
                      setFieldError("");
                    }}
                    placeholder="you@example.com"
                    type="email"
                    value={identifier}
                  />
                </motion.div>
              ) : (
                <>
                  <motion.div variants={itemVariants} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, delay: 0.15 }}>
                    <PasswordField
                      autoComplete="current-password"
                      error={fieldError}
                      label="Password"
                      onChange={(event) => {
                        setPassword(event.target.value);
                        setFieldError("");
                      }}
                      value={password}
                    />
                  </motion.div>
                  <motion.div
                    className="auth-form__row"
                    variants={itemVariants}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: 0.2 }}
                  >
                    <label className="remember-control">
                      <input
                        checked={rememberMe}
                        onChange={(event) => setRememberMe(event.target.checked)}
                        type="checkbox"
                      />
                      Remember me
                    </label>
                    <Link href="/forgot-password">Forgot password?</Link>
                  </motion.div>
                </>
              )}
              <motion.button
                className="button button--primary auth-submit"
                disabled={loading === "EMAIL_PASSWORD"}
                type="submit"
                whileHover={{ y: -2, boxShadow: "0 16px 32px rgba(27, 196, 119, 0.35)" }}
                whileTap={{ scale: 0.98 }}
                variants={itemVariants}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.25 }}
              >
                {loading === "EMAIL_PASSWORD" ? "Signing in…" : "Continue"}
              </motion.button>
            </motion.form>
          ) : null}
        </AnimatePresence>

        <motion.p
          className="auth-switch"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.4 }}
        >
          {mode === "signup" ? (
            <>
              Already have an account? <Link href="/login">Sign in</Link>
            </>
          ) : (
            <>
              New here? <Link href="/signup">Create an account</Link>
            </>
          )}
        </motion.p>
      </AuthCard>
    </AuthShell>
  );
}
