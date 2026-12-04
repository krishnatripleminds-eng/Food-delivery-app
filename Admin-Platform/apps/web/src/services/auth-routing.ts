import { customerAccountService } from "@/services/customer-account-service";

export async function customerDestinationAfterAuth() {
  try {
    const preferences = await customerAccountService.getPreferences();
    return preferences.preferencesCompleted ? "/" : "/onboarding/preferences";
  } catch {
    // Authentication should remain usable if the API is temporarily unavailable.
    return "/";
  }
}
