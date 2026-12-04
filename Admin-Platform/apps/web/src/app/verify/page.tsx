import type { Metadata } from "next";
import { parseRole } from "@/features/auth/auth-config";
import { AuthExperience } from "@/features/auth/auth-experience";

export const metadata: Metadata = { title: "Verify contact | Mealora" };

export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  return (
    <AuthExperience
      accountRole={parseRole(query.role)}
      method={Array.isArray(query.method) ? query.method[0] : query.method}
      view="verify"
    />
  );
}
