import HomeClient from "../HomeClient";
import { isLocalPodPreview } from "@/lib/local-preview";
import { hasSessionCookie } from "@/lib/supabase/session";
import PodListClient from "./PodListClient";

export const metadata = { title: "봉사팟 둘러보기 · 위모" };

export default async function PodsPage() {
  if (await isLocalPodPreview()) return <PodListClient me={null} />;
  return (await hasSessionCookie()) ? <HomeClient /> : <PodListClient me={null} />;
}
