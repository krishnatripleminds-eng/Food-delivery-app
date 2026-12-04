import type { Metadata } from "next";
import { parseRole } from "@/features/auth/auth-config";
import { AuthExperience } from "@/features/auth/auth-experience";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Sign in | Mealora" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if (parseRole(query.role) === "WORKER") redirect("/login");
  return (
    <AuthExperience
      accountRole={parseRole(query.role)}
      continueAsPartner={query.continue === "partner"}
      method={Array.isArray(query.method) ? query.method[0] : query.method}
      view="login"
    />
  );
}
