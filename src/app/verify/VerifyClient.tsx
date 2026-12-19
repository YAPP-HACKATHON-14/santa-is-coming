"use client";

import { useEffect, useState } from "react";
import { useParticipationData, useParticipationWrite } from "@/hooks/useParticipation";
import { getMe } from "@/lib/api/onboarding";
import { ParticipationView, RequestState } from "../ParticipationView";
import VerifyView from "./VerifyView";

export default function VerifyClient({ podId }: { podId: string | null }) {
  const { result, onRetry } = useParticipationData(getMe);
  const write = useParticipationWrite();
  const [name, setName] = useState("김위모");
  const [birthDate, setBirthDate] = useState("2000-01-01");
  const [done, setDone] = useState(false);
  const verified = result && "data" in result && result.data.identityVerified;
  useEffect(() => {
    if (verified || done) window.location.replace(podId ? "/pods/" + podId + "/apply" : "/wallet");
  }, [verified, done, podId]);

  async function onSubmit() {
    const response = await write.submit({ type: "verify", name: name.trim(), birthDate });
    if (response && ("data" in response || response.error.code === "ALREADY_VERIFIED")) setDone(true);
  }

  return (
    <ParticipationView title="모의 본인인증" podId={podId}>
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
      ) : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} podId={podId} />}
    </ParticipationView>
  );
}
