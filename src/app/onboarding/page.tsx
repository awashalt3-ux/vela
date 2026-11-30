import type { Metadata } from "next";
import { OnboardingScreen } from "@/components/auth/onboarding-screen";

export const metadata: Metadata = {
  title: "Créer votre espace",
};

export default function OnboardingPage() {
  return <OnboardingScreen />;
}
