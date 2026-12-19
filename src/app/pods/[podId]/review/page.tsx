import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import ReviewClient from "./ReviewClient";

export const metadata = { title: "활동 후기 · 위모" };

export default async function ReviewPage({ params }: { params: Promise<{ podId: string }> }) {
  const podId = safePodId((await params).podId);
  if (!podId) notFound();
  return <ReviewClient key={podId} podId={podId} />;
}
