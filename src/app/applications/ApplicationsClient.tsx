"use client";

import { useState } from "react";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { cancelApplication, type CancelledApplication } from "@/lib/api/account-activity";
import { usePodHistory } from "@/hooks/usePodHistory";
import { podActivityLink } from "@/lib/api/pod-links";
import { getApplications } from "@/lib/api/participation";
import { ParticipationView, RequestState } from "../ParticipationView";
import ApplicationsView from "./ApplicationsView";

export default function ApplicationsClient() {
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(getApplications);
  const [selected, setSelected] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState<Record<string, CancelledApplication>>({});
  const { busy, error: cancelError, clearError, retrying, submit } = usePodActivityWrite<CancelledApplication>();
  async function confirm() {
    const item = items.find(row => row.applicationId === selected);
    if (!item?.canCancel || loading) return;
    const result = await submit(key => cancelApplication(item.pod.id, item.applicationId, key));
    if (result) {
      setCancelled(current => ({ ...current, [item.applicationId]: result }));
      setSelected(null);
    }
  }
  return (
    <ParticipationView title="내 신청 내역">
      {(!loading && !error || items.length > 0) && (
        <ApplicationsView
          items={items.map(item => {
            const returned = cancelled[item.applicationId];
            return returned
              ? { ...item, ...returned, canCancel: false, activity: null }
              : { ...item, activity: item.status === "APPLIED" ? podActivityLink(item.pod, false) : null };
          })}
          selected={selected} busy={busy || loading} retrying={retrying} error={cancelError?.message}
          onSelect={id => { clearError(); setSelected(id); }} onConfirm={confirm}
          hasMore={hasMore} onMore={onMore}
        />
      )}
      {(loading || error) && <RequestState error={error ?? undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}
