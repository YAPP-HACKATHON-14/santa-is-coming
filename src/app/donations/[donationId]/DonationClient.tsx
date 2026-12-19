"use client";

import { useCallback } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { getDonation, proofUrl } from "@/lib/api/settlement";
import DonationView from "./DonationView";

export default function DonationClient({ donationId }: { donationId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(
    (signal) => getDonation(donationId, signal), [donationId],
  ));
  const donation = result && "data" in result ? result.data : null;

  return (
    <ParticipationView title="물품 기부 내역" podId={donation?.podId}>
      {donation ? (
        <DonationView
          donation={donation}
          proofs={donation.status === "PAID" ? donation.proofs.map(({ id, type, status, fileName }) => ({
            id, type,
            urls: status === "READY" && fileName ? {
              preview: proofUrl(donation.id, id), download: proofUrl(donation.id, id, true),
            } : null,
          })) : []}
          onRefresh={onRetry}
        />
      ) : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}
