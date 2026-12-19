"use client";

import { usePodHistory } from "@/hooks/usePodHistory";
import { podActivityLink } from "@/lib/api/pod-links";
import { getManagedPods } from "@/lib/api/pod-creation";
import { PodHistoryView } from "@/components/PodHistoryView";
import ManagedPodsView from "./ManagedPodsView";

export default function ManagedPodsClient() {
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(getManagedPods);
  return (
    <PodHistoryView tab="my-pods" loading={loading} error={error} onRetry={onRetry}>
      {(!loading && !error || items.length > 0) && (
        <ManagedPodsView
          items={items.map((item) => ({
            ...item, activity: item.canManageAttendance ? podActivityLink(item.pod, true) : null,
          }))}
          hasMore={hasMore} onMore={onMore}
        />
      )}
    </PodHistoryView>
  );
}
