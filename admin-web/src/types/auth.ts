export type UserRole = "CUSTOMER" | "MERCHANT" | "WORKER" | "DELIVERY_PARTNER" | "ADMIN";

export type MerchantBusinessType = "RESTAURANT" | "HOTEL";

export type AuthProvider = "GOOGLE" | "APPLE" | "PHONE_OTP" | "EMAIL_PASSWORD" | "PASSKEY";

export type ProviderAuthStatus =
  | "AUTHENTICATED"
  | "PROFILE_INCOMPLETE"
  | "ERROR"
  | "CANCELLED"
  | "NOT_AVAILABLE"
  | "ACCOUNT_LINK_REQUIRED";

export type PhoneOtpStatus =
  | "IDLE"
  | "SENDING"
  | "CODE_SENT"
  | "VERIFYING"
  | "VERIFIED"
  | "INVALID"
  | "EXPIRED"
  | "RATE_LIMITED"
  | "ERROR";

export type ProfileCompletionStatus = "COMPLETE" | "PARTIAL" | "REQUIRED_ACTION";

export type ProfileFieldType =
  | "TEXT"
  | "EMAIL"
  | "PHONE"
  | "ADDRESS"
  | "SELECT"
  | "MULTI_SELECT"
  | "CHECKBOX"
  | "DATE"
  | "IMAGE";

export type ProfileFieldKey =
  | "fullName"
  | "email"
  | "phoneNumber"
  | "deliveryAddress"
  | "termsConsent"
  | "preferredLanguage"
  | "dietaryPreference"
  | "favoriteCuisines"
  | "notificationPreferences";

export interface ProfileFieldDefinition {
  key: ProfileFieldKey;
  label: string;
  type: ProfileFieldType;
  required: boolean;
  order: number;
  placeholder?: string;
  options?: Array<{ label: string; value: string }>;
  validation?: "NAME" | "EMAIL" | "PHONE" | "ADDRESS" | "CONSENT";
}

export interface ProfileCompletionState {
  status: ProfileCompletionStatus;
  fields: ProfileFieldDefinition[];
  missingRequiredFields: ProfileFieldKey[];
  completedFields: ProfileFieldKey[];
  currentStep: number;
}

export interface ProviderAuthUser {
  displayName?: string;
  email?: string;
  emailIsPrivate?: boolean;
  role: UserRole;
}

export interface ProviderAuthResult {
  status: ProviderAuthStatus;
  provider: AuthProvider;
  user?: ProviderAuthUser;
  missingFields: ProfileFieldKey[];
  message?: string;
}

export interface PhoneChallengeResult {
  status: PhoneOtpStatus;
  channelHint: string;
  expiresInSeconds: number;
  message?: string;
}

export interface CompleteProfileRequest {
  role: UserRole;
  values: Partial<Record<ProfileFieldKey, string | boolean | string[]>>;
  skippedFields?: ProfileFieldKey[];
}

export type AuthenticationStatus =
  | "idle"
  | "submitting"
  | "success"
  | "error"
  | "verification_required";

export interface AuthServiceError {
  code: "INVALID_CREDENTIALS" | "INVALID_CHALLENGE" | "EXPIRED_CHALLENGE" | "REQUEST_FAILED";
  message: string;
}

export type AuthServiceResult<T> =
  | { ok: true; status: "success" | "verification_required"; data: T }
  | { ok: false; status: "error"; error: AuthServiceError };

export interface LoginRequest {
  identifier: string;
  password: string;
  rememberMe: boolean;
  role: UserRole;
}

export interface SignupRequest {
  role: Exclude<UserRole, "ADMIN">;
  name: string;
  email?: string;
  phone?: string;
  password: string;
  businessName?: string;
  businessType?: MerchantBusinessType;
  invitationCode?: string;
  acceptedTerms: boolean;
}

export interface VerificationRequest {
  code: string;
  role: UserRole;
}

export interface PasswordResetRequest {
  identifier: string;
}

export interface ResetPasswordRequest {
  password: string;
}

export interface AuthProfilePreview {
  displayName: string;
  role: UserRole;
}

export interface ChallengePreview {
  channelHint: string;
  expiresInSeconds: number;
}
