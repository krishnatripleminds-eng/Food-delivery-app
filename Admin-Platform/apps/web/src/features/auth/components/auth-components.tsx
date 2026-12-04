"use client";

import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, useScroll } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import { useId, useLayoutEffect, useRef, useState, useEffect } from "react";
import { ArrowRightIcon, CheckIcon, ShieldIcon, GoogleIcon, AppleIcon, MailIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { nextPasswordVisibility, passwordInputType } from "@/features/auth/auth-ui-state";

gsap.registerPlugin(ScrollTrigger);

export function AuthShell({ children }: { children: ReactNode }) {
  const shellRef = useRef<HTMLElement>(null);
  const visualRef = useRef<HTMLDivElement>(null);
  const layersRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ target: shellRef, offset: ["start start", "end start"] });
  const prefersReducedMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell || prefersReducedMotion) return;

    const context = gsap.context(() => {
      gsap.fromTo(
        ".auth-shell__content",
        { opacity: 0, x: -32 },
        { opacity: 1, x: 0, duration: 0.85, ease: "power3.out" }
      );
      gsap.fromTo(
        ".auth-card",
        { opacity: 0, y: 28, scale: 0.97 },
        { opacity: 1, y: 0, scale: 1, duration: 0.9, delay: 0.1, ease: "power3.out" }
      );
      gsap.fromTo(
        ".auth-visual__overlay",
        { opacity: 0, y: 36 },
        { opacity: 1, y: 0, duration: 1.0, delay: 0.2, ease: "power3.out" }
      );
    }, shell);

    return () => context.revert();
  }, [prefersReducedMotion]);

  useLayoutEffect(() => {
    if (prefersReducedMotion) return;
    const layers = layersRef.current;
    const visual = visualRef.current;
    if (!layers || !visual) return;

    const context = gsap.context(() => {
      const layerElements = Array.from(layers.querySelectorAll<HTMLDivElement>(".auth-visual__layer"));
      if (layerElements.length < 3) return;

      const layer0 = layerElements[0]!;
      const layer1 = layerElements[1]!;
      const layer2 = layerElements[2]!;

      gsap.fromTo(
        layerElements,
        { opacity: 0, scale: 1.15 },
        { opacity: 0.12, scale: 1, duration: 1.4, stagger: 0.15, ease: "power2.out", delay: 0.3 }
      );

      gsap.to(layer0, {
        y: -40,
        x: -20,
        rotation: 0.5,
        duration: 20,
        ease: "none",
        repeat: -1,
        yoyo: true,
      });
      gsap.to(layer1, {
        y: 30,
        x: 15,
        rotation: -0.3,
        duration: 25,
        ease: "none",
        repeat: -1,
        yoyo: true,
      });
      gsap.to(layer2, {
        y: -20,
        x: -10,
        rotation: 0.2,
        duration: 30,
        ease: "none",
        repeat: -1,
        yoyo: true,
      });
    }, visual);

    return () => context.revert();
  }, [prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) return;
    const overlay = overlayRef.current;
    const shell = shellRef.current;
    if (!overlay || !shell) return;

    const context = gsap.context(() => {
      gsap.to(overlay, {
        y: scrollY.get(),
        ease: "none",
        scrollTrigger: {
          trigger: shell,
          start: "top top",
          end: "bottom top",
          scrub: 0.5,
        },
      });
    }, overlay);

    return () => context.revert();
  }, [scrollY, prefersReducedMotion]);

  return (
    <main className="auth-shell" ref={shellRef}>
      <AuthHeader />
      <section className="auth-shell__panel">
        <div className="auth-shell__content">{children}</div>
      </section>
      <aside className="auth-visual" aria-label="Mealora marketplace preview" ref={visualRef}>
        <div className="auth-visual__layers" ref={layersRef}>
          <div className="auth-visual__layer auth-visual__layer--back" style={{ backgroundImage: 'url("/auth-food-landscape-v2.png")' }} />
          <div className="auth-visual__layer auth-visual__layer--mid" style={{ backgroundImage: 'url("/auth-food-landscape.png")' }} />
          <div className="auth-visual__layer auth-visual__layer--fore" style={{ backgroundImage: 'url("/auth-food-landscape-v2.png")' }} />
        </div>
        <div className="auth-visual__overlay" ref={overlayRef}>
          <motion.span
            className="auth-visual__badge"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.4, ease: "easeOut" }}
          >
            Trusted local marketplace
          </motion.span>
          <motion.blockquote
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.5, ease: "easeOut" }}
          >
            Good food nearby, with every detail clear before you order.
          </motion.blockquote>
          <motion.div
            className="auth-visual__proof"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6, ease: "easeOut" }}
          >
            <span>
              <CheckIcon style={{ width: 14, height: 14 }} /> Clear delivery details
            </span>
            <span>
              <ShieldIcon style={{ width: 14, height: 14 }} /> Account safety by design
            </span>
          </motion.div>
        </div>
      </aside>
    </main>
  );
}

export function AuthHeader() {
  return (
    <header className="auth-header">
      <Link className="brand" href="/" aria-label="Mealora home">
        <motion.span
          className="mealora-logo mealora-logo--auth"
          aria-hidden="true"
          initial={{ scale: 0.8, rotate: -12 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          <Image src="/mealora-logo.png" alt="Mealora" width={148} height={52} />
        </motion.span>
      </Link>
      <motion.a
        className="auth-header__back"
        href="/"
        aria-label="Skip sign in and return to marketplace"
        initial={{ opacity: 0, x: 20 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.5, delay: 0.3, ease: "easeOut" }}
        whileHover={{ x: 4 }}
        whileTap={{ scale: 0.98 }}
      >
        <span>Skip</span>
        <ArrowRightIcon style={{ width: 16, height: 16 }} />
      </motion.a>
    </header>
  );
}

export function AuthCard({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      className={`auth-card ${className}`}
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.6, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

interface AuthFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function AuthField({ label, error, hint, id, ...props }: AuthFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const [isFocused, setIsFocused] = useState(false);

  return (
    <motion.label
      className={`auth-field${error ? " auth-field--error" : ""} ${isFocused ? " auth-field--focused" : ""}`}
      htmlFor={inputId}
      layout
    >
      <motion.span
        className="auth-field__label"
        animate={{ color: error ? "#ff8b68" : isFocused ? "#1bc477" : "#dcebe2" }}
        transition={{ duration: 0.15 }}
      >
        {label}
      </motion.span>
      <input
        aria-describedby={error || hint ? messageId : undefined}
        aria-invalid={Boolean(error)}
        id={inputId}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        {...props}
      />
      {error ? (
        <motion.small id={messageId} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {error}
        </motion.small>
      ) : hint ? (
        <small id={messageId}>{hint}</small>
      ) : null}
    </motion.label>
  );
}

interface PasswordFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  error?: string;
  hint?: string;
  revealLabel?: string;
}

export function PasswordField({
  revealLabel = "password",
  label,
  error,
  hint,
  id,
  ...inputProps
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const [isFocused, setIsFocused] = useState(false);

  return (
    <motion.label
      className={`auth-field${error ? " auth-field--error" : ""} ${isFocused ? " auth-field--focused" : ""}`}
      htmlFor={inputId}
      layout
    >
      <motion.span
        className="auth-field__label"
        animate={{ color: error ? "#ff8b68" : isFocused ? "#1bc477" : "#dcebe2" }}
        transition={{ duration: 0.15 }}
      >
        {label}
      </motion.span>
      <span className="password-control">
        <input
          {...inputProps}
          aria-describedby={error || hint ? messageId : undefined}
          aria-invalid={Boolean(error)}
          id={inputId}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          type={visible ? "text" : "password"}
        />
        <motion.button
          aria-label={`${visible ? "Hide" : "Show"} ${revealLabel}`}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          type="button"
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
        >
          {visible ? "Hide" : "Show"}
        </motion.button>
      </span>
      {error ? (
        <motion.small id={messageId} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
          {error}
        </motion.small>
      ) : hint ? (
        <small id={messageId}>{hint}</small>
      ) : null}
    </motion.label>
  );
}

export function OTPInput({
  value,
  onChange,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  return (
    <AuthField
      autoComplete="one-time-code"
      error={error}
      id="verification-code"
      inputMode="numeric"
      label="6-digit verification code"
      maxLength={6}
      onChange={(event) => onChange(event.target.value.replace(/\D/g, "").slice(0, 6))}
      pattern="[0-9]*"
      placeholder="• • • • • •"
      value={value}
    />
  );
}

export function AuthError({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="auth-message auth-message--error"
      role="alert"
      initial={{ opacity: 0, y: -10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
    >
      {children}
    </motion.div>
  );
}

export function AuthSuccess({
  action,
  title,
  children,
}: {
  action?: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <motion.div
      className="auth-success"
      role="status"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: "easeOut" }}
    >
      <motion.span
        className="auth-success__check"
        initial={{ scale: 0, rotate: -180 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.2 }}
      >
        <CheckIcon />
      </motion.span>
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.1 }}>
        {title}
      </motion.h1>
      <motion.p initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, delay: 0.2 }}>
        {children}
      </motion.p>
      <motion.a
        className="button button--primary"
        href="/"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 0.98 }}
      >
        Return to marketplace
      </motion.a>
      {action}
    </motion.div>
  );
}

export function RoleContextBanner({ eyebrow, detail }: { eyebrow: string; detail: string }) {
  return (
    <motion.div
      className="role-banner"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
    >
      <ShieldIcon />
      <span>
        <strong>{eyebrow}</strong>
        <small>{detail}</small>
      </span>
    </motion.div>
  );
}

export function TermsConsent({
  checked,
  error,
  onChange,
}: {
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <motion.div
      className="terms-consent"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.3 }}
    >
      <label>
        <input
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        <span>I agree to the Terms and acknowledge the Privacy Notice.</span>
      </label>
      {error ? <small role="alert">{error}</small> : null}
    </motion.div>
  );
}
