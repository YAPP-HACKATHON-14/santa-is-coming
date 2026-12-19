"use client";

import { useEffect, useState } from "react";
import { useParticipationData, useParticipationWrite } from "@/hooks/useParticipation";
import { getWallet } from "@/lib/api/participation";
import { getMe } from "@/lib/api/onboarding";
import { ParticipationView, RequestState } from "../ParticipationView";
import VerifyView from "./VerifyView";

export default function VerifyClient({ podId, createIntent }: { podId: string | null; createIntent: boolean }) {
  const { result, onRetry } = useParticipationData(getMe);
  const write = useParticipationWrite();
  const [name, setName] = useState("김위모");
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [done, setDone] = useState(false);
  const verified = result && "data" in result && result.data.identityVerified;
  useEffect(() => {
    if (!verified && !done) return;
    if (!createIntent) {
      window.location.replace(podId ? "/pods/" + podId + "/apply" : "/wallet");
      return;
    }
    const controller = new AbortController();
    getWallet(controller.signal).then((wallet) => {
      if (controller.signal.aborted) return;
      const short = "data" in wallet && wallet.data.pointBalance < wallet.data.creatorDepositPoints;
      window.location.replace(short ? "/wallet?intent=create" : "/pods/new");
    });
    return () => controller.abort();
  }, [verified, done, podId, createIntent]);

  async function onSubmit() {
    const response = await write.submit({ type: "verify", name: name.trim(), birthDate });
    if (response && ("data" in response || response.error.code === "ALREADY_VERIFIED")) setDone(true);
  }

  return (
    <ParticipationView title="모의 본인인증" podId={podId} createIntent={createIntent}>
      {result && "data" in result && !verified && !done ? (
        <VerifyView
          name={name} birthDate={birthDate}
          busy={write.busy} retrying={write.retrying}
          disabled={!name.trim() || !birthDate}
          error={write.error?.message}
          onNameChange={(value) => { write.clearError(); setName(value); }}
          onDateChange={(value) => { write.clearError(); setBirthDate(value); }}
          onSubmit={onSubmit}
        />
      ) : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} podId={podId} createIntent={createIntent} />}
    </ParticipationView>
  );
}
