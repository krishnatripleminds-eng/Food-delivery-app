import type { Metadata } from "next";
import { FoodPreferencesOnboarding } from "@/features/onboarding/food-preferences-onboarding";

export const metadata: Metadata = { title: "Personalize your food experience | Mealora" };

export default function FoodPreferencesPage() {
  return <FoodPreferencesOnboarding />;
}
