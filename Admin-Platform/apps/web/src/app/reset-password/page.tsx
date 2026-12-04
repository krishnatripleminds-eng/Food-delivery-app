import type { Metadata } from "next";
import { AuthExperience } from "@/features/auth/auth-experience";

export const metadata: Metadata = { title: "Reset password | Mealora" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const code = Array.isArray(query.oobCode) ? query.oobCode[0] : query.oobCode;
  return <AuthExperience accountRole="CUSTOMER" view="reset" method={code} />;
}
