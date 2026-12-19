"use client";

import { useEffect, useState } from "react";
import { getMe, type Me } from "@/lib/api/onboarding";
import PodListClient from "./pods/PodListClient";
import { HomeView } from "./HomeView";
import { WelcomeView } from "./WelcomeView";

export default function HomeClient({ browse = false }: { browse?: boolean }) {
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    getMe(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if ("data" in result) setMe(result.data);
      else if (["PROFILE_INCOMPLETE", "UNAUTHENTICATED"].includes(result.error.code)) {
        setNeedsOnboarding(true);
      } else setError(result.error.message);
    });
    return () => controller.abort();
  }, []);

  if (needsOnboarding) return browse ? <PodListClient me={null} /> : <WelcomeView />;
  if (me) return <PodListClient me={me} />;
  return <HomeView error={error} onRetry={() => window.location.reload()} />;
}
