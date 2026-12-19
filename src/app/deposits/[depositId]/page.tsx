import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import SettlementClient from "./SettlementClient";

export const metadata = { title: "보증금 정산 · 위모" };

export default async function SettlementPage({ params }: { params: Promise<{ depositId: string }> }) {
  const depositId = safePodId((await params).depositId);
  if (!depositId) notFound();
  return <SettlementClient key={depositId} depositId={depositId} />;
}
