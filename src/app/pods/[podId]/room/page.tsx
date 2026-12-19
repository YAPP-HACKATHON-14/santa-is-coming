import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import RoomClient from "./RoomClient";

export const metadata = { title: "팟 방 · 위모" };

export default async function RoomPage({ params }: { params: Promise<{ podId: string }> }) {
  const podId = safePodId((await params).podId);
  if (!podId) notFound();
  return <RoomClient key={podId} podId={podId} />;
}
