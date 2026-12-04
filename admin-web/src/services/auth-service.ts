import type {
  AuthProfilePreview,
  AuthProvider,
  AuthServiceResult,
  ChallengePreview,
  CompleteProfileRequest,
  LoginRequest,
  PasswordResetRequest,
  PhoneChallengeResult,
  ProfileCompletionState,
  ProviderAuthResult,
  ResetPasswordRequest,
  SignupRequest,
  UserRole,
  VerificationRequest,
} from "@/types/auth";

export interface AuthService {
  login(request: LoginRequest): Promise<AuthServiceResult<AuthProfilePreview>>;
  loginWithEmail(request: LoginRequest): Promise<AuthServiceResult<AuthProfilePreview>>;
  signInWithGoogle(
    scenario?: "PROFILE_INCOMPLETE" | "SUCCESS" | "CANCELLED" | "ERROR" | "ACCOUNT_LINK_REQUIRED",
  ): Promise<ProviderAuthResult>;
  signInWithApple(
    scenario?: "PROFILE_INCOMPLETE" | "SUCCESS" | "CANCELLED" | "ERROR" | "ACCOUNT_LINK_REQUIRED",
  ): Promise<ProviderAuthResult>;
  signInWithPhone(phoneNumber: string): Promise<PhoneChallengeResult>;
  signInWithPasskey(scenario?: "NOT_AVAILABLE" | "SUCCESS"): Promise<ProviderAuthResult>;
  signInWithProvider(provider: AuthProvider): Promise<ProviderAuthResult>;
  signup(request: SignupRequest): Promise<AuthServiceResult<ChallengePreview>>;
  requestPasswordReset(request: PasswordResetRequest): Promise<AuthServiceResult<ChallengePreview>>;
  resetPassword(request: ResetPasswordRequest): Promise<AuthServiceResult<{ completed: true }>>;
  verifyChallenge(request: VerificationRequest): Promise<AuthServiceResult<AuthProfilePreview>>;
  resendChallenge(role: UserRole): Promise<AuthServiceResult<ChallengePreview>>;
  getProfileCompletion(source?: AuthProvider): Promise<ProfileCompletionState>;
  completeProfile(request: CompleteProfileRequest): Promise<ProfileCompletionState>;
  saveProfileProgress(request: CompleteProfileRequest): Promise<ProfileCompletionState>;
}
