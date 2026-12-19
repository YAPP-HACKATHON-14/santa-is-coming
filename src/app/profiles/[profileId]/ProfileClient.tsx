"use client";

import { useCallback } from "react";
import { useParticipationData } from "@/hooks/useParticipation";
import { getPublicProfile } from "@/lib/api/account-activity";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import ProfileView from "./ProfileView";

export default function ProfileClient({ profileId }: { profileId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(
    (signal) => getPublicProfile(profileId, signal), [profileId],
  ));
  return (
    <ParticipationView title="공개 프로필">
      {result && "data" in result ? <ProfileView profile={result.data} />
        : <RequestState error={result?.error} onRetry={onRetry} />}
    </ParticipationView>
  );
}
