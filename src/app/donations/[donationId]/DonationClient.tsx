"use client";

import { useCallback } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { isBrowserPreview } from "@/lib/api/app-fetch";
import { getDonation, proofUrl, type DonationDetail, type Proof } from "@/lib/api/settlement";
import { proofImage } from "@/lib/proof-image";
import DonationView from "./DonationView";

function fileLinks(donation: DonationDetail, proof: Proof) {
  if (proof.status !== "READY" || !proof.fileName) return null;
  if (isBrowserPreview()) {
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(proofImage(donation, proof));
    return { preview: url, download: url };
  }
  return { preview: proofUrl(donation.id, proof.id), download: proofUrl(donation.id, proof.id, true) };
}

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
          proofs={donation.status === "PAID" ? donation.proofs.map((proof) => ({
            id: proof.id, type: proof.type, urls: fileLinks(donation, proof),
          })) : []}
          onRefresh={onRetry}
        />
      ) : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}
