const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\s-]{8,14}$/;

export type FieldErrors = Record<string, string>;

export function validateRoleSignup(values: {
  role: "MERCHANT" | "WORKER" | "DELIVERY_PARTNER";
  businessName?: string;
  businessType?: string;
  invitationCode?: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (values.role === "MERCHANT") {
    if ((values.businessName ?? "").trim().length < 2)
      errors.businessName = "Enter the business name.";
    if (!values.businessType || !["RESTAURANT", "HOTEL"].includes(values.businessType))
      errors.businessType = "Choose Restaurant or Hotel.";
  }
  if (values.role === "WORKER" && (values.invitationCode ?? "").trim().length < 4)
    errors.invitationCode = "Enter the invitation code supplied by your merchant.";
  return errors;
}

export function isValidIdentifier(value: string) {
  const trimmed = value.trim();
  return EMAIL_PATTERN.test(trimmed) || PHONE_PATTERN.test(trimmed);
}

export function isValidEmail(value: string) {
  return EMAIL_PATTERN.test(value.trim());
}

export function isValidPhone(value: string) {
  return PHONE_PATTERN.test(value.trim());
}

export function validateProfileField(
  validation: "NAME" | "EMAIL" | "PHONE" | "ADDRESS" | "CONSENT" | undefined,
  value: string | boolean | string[] | undefined,
) {
  if (validation === "CONSENT") return value === true ? "" : "Consent is required to continue.";
  if (typeof value !== "string") return "This field is required.";
  if (validation === "NAME" && value.trim().length < 2) return "Enter your full name.";
  if (validation === "EMAIL" && !isValidEmail(value)) return "Enter a valid email address.";
  if (validation === "PHONE" && !isValidPhone(value)) return "Enter a valid mobile number.";
  if (validation === "ADDRESS" && value.trim().length < 8)
    return "Enter a complete delivery address.";
  return value.trim() ? "" : "This field is required.";
}

export function validateLogin(values: { identifier: string; password: string }): FieldErrors {
  const errors: FieldErrors = {};
  if (!isValidIdentifier(values.identifier))
    errors.identifier = "Enter a valid email or mobile number.";
  if (values.password.length < 8) errors.password = "Password must contain at least 8 characters.";
  return errors;
}

export function validateSignup(values: {
  name: string;
  identifier: string;
  password: string;
  confirmPassword: string;
  acceptedTerms: boolean;
}): FieldErrors {
  const errors = validateLogin({ identifier: values.identifier, password: values.password });
  if (values.name.trim().length < 2) errors.name = "Enter your full name.";
  if (values.confirmPassword !== values.password)
    errors.confirmPassword = "Passwords do not match.";
  if (!values.acceptedTerms) errors.acceptedTerms = "Accept the terms to continue.";
  return errors;
}

export function validateOtp(code: string): FieldErrors {
  return /^\d{6}$/.test(code) ? {} : { code: "Enter the complete 6-digit code." };
}

export function validateResetPassword(values: {
  password: string;
  confirmPassword: string;
}): FieldErrors {
  const errors: FieldErrors = {};
  if (values.password.length < 8) errors.password = "Use at least 8 characters.";
  if (!/[A-Z]/.test(values.password)) errors.password = "Add at least one uppercase letter.";
  if (!/[0-9]/.test(values.password)) errors.password = "Add at least one number.";
  if (values.password !== values.confirmPassword)
    errors.confirmPassword = "Passwords do not match.";
  return errors;
}

export function hasErrors(errors: FieldErrors) {
  return Object.keys(errors).length > 0;
}
