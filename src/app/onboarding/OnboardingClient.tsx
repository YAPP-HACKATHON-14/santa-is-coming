"use client";

import { useOnboarding } from "@/hooks/useOnboarding";
import OnboardingView from "./OnboardingView";

export default function OnboardingClient() {
  const onboarding = useOnboarding();
  return <OnboardingView {...onboarding} />;
}
