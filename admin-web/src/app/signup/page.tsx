import type { Metadata } from "next";
import { parseRole } from "@/features/auth/auth-config";
import { AuthExperience } from "@/features/auth/auth-experience";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Create account | Mealora" };

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  if (parseRole(query.role) === "WORKER") redirect("/signup");
  return <AuthExperience accountRole={parseRole(query.role)} view="signup" />;
}
