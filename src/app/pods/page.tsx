import HomeClient from "../HomeClient";
import { isLocalPodPreview } from "@/lib/local-preview";
import { hasSessionCookie } from "@/lib/supabase/session";
import PodListClient from "./PodListClient";

export const metadata = { title: "봉사팟 둘러보기 · 위모" };

export default async function PodsPage() {
  if (await isLocalPodPreview()) {
    return (
      <>
        <p className="bg-wemo-gold-100 px-3 py-2 text-center text-sm text-wemo-gold-950">
          로컬 미리보기 · 예시 봉사팟만 표시돼요.
        </p>
        <PodListClient me={null} />
      </>
    );
  }
  return (await hasSessionCookie()) ? <HomeClient /> : <PodListClient me={null} />;
}
