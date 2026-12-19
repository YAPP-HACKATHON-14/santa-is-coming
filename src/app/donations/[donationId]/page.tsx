import { notFound } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import DonationClient from "./DonationClient";

export const metadata = { title: "물품 기부 내역 · 위모" };

export default async function DonationPage({ params }: { params: Promise<{ donationId: string }> }) {
  const donationId = safePodId((await params).donationId);
  if (!donationId) notFound();
  return <DonationClient key={donationId} donationId={donationId} />;
}
