"use client";

import { usePodHistory } from "@/hooks/usePodHistory";
import { getManagedPods } from "@/lib/api/pod-creation";
import { ParticipationView, RequestState } from "../ParticipationView";
import ManagedPodsView from "./ManagedPodsView";

export default function ManagedPodsClient() {
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(getManagedPods);
  return (
    <ParticipationView title="내가 만든 팟">
      {(!loading && !error || items.length > 0) && (
        <ManagedPodsView items={items} hasMore={hasMore} onMore={onMore} />
      )}
      {(loading || error) && <RequestState error={error ?? undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}
