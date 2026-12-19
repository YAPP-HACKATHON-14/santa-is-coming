import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import ApplyClient from "./ApplyClient";

export const metadata = { title: "신청 확인 · 위모" };

export default async function ApplyPage({ params }: { params: Promise<{ podId: string }> }) {
  const podId = safePodId((await params).podId);
  if (!podId) notFound();
  return <ApplyClient key={podId} podId={podId} />;
}
