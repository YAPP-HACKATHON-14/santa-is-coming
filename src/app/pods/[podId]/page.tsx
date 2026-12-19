import { isLocalPodPreview } from "@/lib/local-preview";
import PodDetailClient from "./PodDetailClient";

export const metadata = { title: "봉사팟 상세 · 위모" };

export default async function PodPage({ params }: PageProps<"/pods/[podId]">) {
  const { podId } = await params;
  return <PodDetailClient key={podId} id={podId} preview={await isLocalPodPreview()} />;
}
