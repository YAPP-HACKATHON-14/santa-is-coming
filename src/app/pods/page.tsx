import HomeClient from "../HomeClient";
import { hasSessionCookie } from "@/lib/supabase/session";
import PodListClient from "./PodListClient";

export const metadata = { title: "봉사팟 둘러보기 · 위모" };

export default async function PodsPage() {
  return (await hasSessionCookie()) ? <HomeClient /> : <PodListClient me={null} />;
}
