"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useState } from "react";
import { validateProfileField } from "@/features/auth/auth-validation";
import {
  AuthCard,
  AuthError,
  AuthField,
  AuthShell,
} from "@/features/auth/components/auth-components";
import { mockAuthService } from "@/services/mock-auth-service";
import type {
  AuthProvider,
  ProfileCompletionState,
  ProfileFieldDefinition,
  ProfileFieldKey,
} from "@/types/auth";

type ProfileValue = string | boolean | string[];

export function ProfileCompletion({
  source,
  returnTo,
}: {
  source: AuthProvider;
  returnTo?: string;
}) {
  const [profile, setProfile] = useState<ProfileCompletionState | null>(null);
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Partial<Record<ProfileFieldKey, ProfileValue>>>({});
  const [skippedFields, setSkippedFields] = useState<ProfileFieldKey[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    let active = true;
    mockAuthService.getProfileCompletion(source).then((state) => {
      if (!active) return;
      setProfile(state);
      if (state.status === "COMPLETE") setFinished(true);
    });
    return () => {
      active = false;
    };
  }, [source]);

  const field = profile?.fields[step];

  function update(value: ProfileValue) {
    if (!field) return;
    setValues((current) => ({ ...current, [field.key]: value }));
    setError("");
  }

  async function continueProfile(event: FormEvent) {
    event.preventDefault();
    if (!profile || !field) return;
    const message = validateProfileField(field.validation, values[field.key]);
    if (field.required && message) {
      setError(message);
      return;
    }
    setSaving(true);
    const isLast = step === profile.fields.length - 1;
    const nextState = isLast
      ? await mockAuthService.completeProfile({
          role: "CUSTOMER",
          values,
          skippedFields,
        })
      : await mockAuthService.saveProfileProgress({
          role: "CUSTOMER",
          values,
          skippedFields,
        });
    setSaving(false);
    setProfile(nextState);
    if (isLast && nextState.status !== "REQUIRED_ACTION") {
      setFinished(true);
      return;
    }
    if (isLast && nextState.status === "REQUIRED_ACTION") {
      const firstMissing = profile.fields.findIndex((item) =>
        nextState.missingRequiredFields.includes(item.key),
      );
      setStep(Math.max(0, firstMissing));
      setError("Complete this required detail before continuing.");
      return;
    }
    setStep((current) => current + 1);
  }

  function skipOptional() {
    if (!profile || !field || field.required) return;
    setSkippedFields((current) => [...current, field.key]);
    if (step === profile.fields.length - 1) {
      setFinished(true);
      return;
    }
    setStep((current) => current + 1);
  }

  if (!profile) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="profile-loading" role="status">
            Checking what is still needed…
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  if (finished) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="profile-complete" role="status">
            <span>✓</span>
            <p className="eyebrow">Profile ready</p>
            <h1>You're all set.</h1>
            <p>
              Your mock profile has the required information. You can continue exploring food
              nearby.
            </p>
            <Link className="button button--primary" href={returnTo ?? "/"}>
              {returnTo ? "Return to checkout" : "Continue to food"}
            </Link>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

  if (!field) return null;
  const total = profile.fields.length;
  const percent = Math.round(((step + 1) / total) * 100);

  return (
    <AuthShell>
      <AuthCard>
        <div
          aria-label={`Step ${step + 1} of ${total}`}
          aria-valuemax={total}
          aria-valuemin={1}
          aria-valuenow={step + 1}
          className="profile-progress"
          role="progressbar"
        >
          <span style={{ width: `${percent}%` }} />
        </div>
        <div className="auth-heading profile-heading">
          <p className="eyebrow">
            Complete your profile · Step {step + 1} of {total}
          </p>
          <h1>Almost there</h1>
          <p>
            Complete this detail to continue. We will not ask again for information your provider
            already supplied.
          </p>
        </div>
        {error ? <AuthError>{error}</AuthError> : null}
        <form className="auth-form profile-question" onSubmit={continueProfile} noValidate>
          <ProfileQuestion field={field} onChange={update} value={values[field.key]} />
          <button className="button button--primary auth-submit" disabled={saving} type="submit">
            {saving ? "Saving…" : step === total - 1 ? "Complete profile" : "Continue"}
          </button>
          {!field.required ? (
            <button className="profile-skip" onClick={skipOptional} type="button">
              Skip for now
            </button>
          ) : null}
        </form>
        <p className="profile-security-note">
          Your progress is held only in the frontend mock service for this demonstration.
        </p>
      </AuthCard>
    </AuthShell>
  );
}

function ProfileQuestion({
  field,
  value,
  onChange,
}: {
  field: ProfileFieldDefinition;
  value?: ProfileValue;
  onChange: (value: ProfileValue) => void;
}) {
  if (field.type === "CHECKBOX") {
    return (
      <label className="profile-checkbox">
        <input
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        <span>{field.label}</span>
      </label>
    );
  }
  if (field.type === "SELECT") {
    return (
      <label className="auth-field" htmlFor={`profile-${field.key}`}>
        <span>{field.label}</span>
        <select
          id={`profile-${field.key}`}
          onChange={(event) => onChange(event.target.value)}
          value={typeof value === "string" ? value : ""}
        >
          <option value="">Choose an option</option>
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <AuthField
      autoComplete={
        field.type === "PHONE"
          ? "tel"
          : field.type === "EMAIL"
            ? "email"
            : field.type === "ADDRESS"
              ? "street-address"
              : "name"
      }
      id={`profile-${field.key}`}
      inputMode={field.type === "PHONE" ? "tel" : undefined}
      label={field.label}
      onChange={(event) => onChange(event.target.value)}
      placeholder={field.placeholder}
      type={field.type === "EMAIL" ? "email" : "text"}
      value={typeof value === "string" ? value : ""}
    />
  );
}
