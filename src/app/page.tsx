import { hasSessionCookie } from "@/lib/supabase/session";
import HomeClient from "./HomeClient";
import { WelcomeView } from "./HomeView";

export default async function Home() {
  return (await hasSessionCookie()) ? <HomeClient /> : <WelcomeView />;
}
