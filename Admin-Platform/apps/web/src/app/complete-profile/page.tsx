import type { Metadata } from "next";
import { ProfileCompletion } from "@/features/auth/profile-completion";
import type { AuthProvider } from "@/types/auth";

export const metadata: Metadata = { title: "Complete profile | Mealora" };

function parseSource(value?: string | string[]): AuthProvider {
  const normalized = (Array.isArray(value) ? value[0] : value)?.toLocaleUpperCase();
  if (normalized === "APPLE") return "APPLE";
  if (normalized === "PASSKEY") return "PASSKEY";
  return "GOOGLE";
}

function parseReturnTo(value?: string | string[]) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate?.startsWith("/") && !candidate.startsWith("//") ? candidate : undefined;
}

export default async function CompleteProfilePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  return (
    <ProfileCompletion
      returnTo={parseReturnTo(query.returnTo)}
      source={parseSource(query.source)}
    />
  );
}
