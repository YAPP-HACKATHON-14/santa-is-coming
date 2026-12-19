"use client";

import { usePodHistory } from "@/hooks/usePodHistory";
import { getApplications } from "@/lib/api/participation";
import { ParticipationView, RequestState } from "../ParticipationView";
import ApplicationsView from "./ApplicationsView";

export default function ApplicationsClient() {
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(getApplications);
  return (
    <ParticipationView title="내 신청 내역">
      {(!loading && !error || items.length > 0) && (
        <ApplicationsView items={items} hasMore={hasMore} onMore={onMore} />
      )}
      {(loading || error) && <RequestState error={error ?? undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}
