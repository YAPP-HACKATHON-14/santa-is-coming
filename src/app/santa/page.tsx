import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import SantaClient from "./SantaClient";

export const metadata = { title: "봉사 완료 체험 · 위모" };

export default async function SantaPage({ searchParams }: PageProps<"/santa">) {
  const { podId: raw } = await searchParams;
  const podId = safePodId(raw);
  if (raw !== undefined && !podId) notFound();
  return <SantaClient key={podId} podId={podId} />;
}
