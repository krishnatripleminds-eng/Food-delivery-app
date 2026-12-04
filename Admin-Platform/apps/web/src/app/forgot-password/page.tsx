import type { Metadata } from "next";
import { AuthExperience } from "@/features/auth/auth-experience";

export const metadata: Metadata = { title: "Forgot password | Mealora" };

export default function ForgotPasswordPage() {
  return <AuthExperience accountRole="CUSTOMER" view="forgot" />;
}
