import { isLocalPodPreview } from "@/lib/local-preview";
import { hasSessionCookie } from "@/lib/supabase/session";
import HomeClient from "./HomeClient";
import { WelcomeView } from "./WelcomeView";

export default async function Home() {
  if (await isLocalPodPreview()) return <HomeClient />;
  return (await hasSessionCookie()) ? <HomeClient /> : <WelcomeView />;
}
