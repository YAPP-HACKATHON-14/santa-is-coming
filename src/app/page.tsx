import { isLocalPodPreview } from "@/lib/local-preview";
import { hasSessionCookie } from "@/lib/supabase/session";
import HomeClient from "./HomeClient";
import { WelcomeView } from "./HomeView";

export default async function Home() {
  if (await isLocalPodPreview()) return <WelcomeView />;
  return (await hasSessionCookie()) ? <HomeClient /> : <WelcomeView />;
}
