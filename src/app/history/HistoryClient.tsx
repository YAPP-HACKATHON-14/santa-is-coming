"use client";

import { useCallback, useState } from "react";
import { usePodHistory } from "@/hooks/usePodHistory";
import { getHistory, type LedgerKind } from "@/lib/api/account-activity";
import { ParticipationView, RequestState } from "../ParticipationView";
import HistoryView from "./HistoryView";

function FilteredHistory({ type, onType }: {
  type: LedgerKind | ""; onType: (value: LedgerKind | "") => void;
}) {
  const load = useCallback((signal: AbortSignal, cursor?: string) =>
    getHistory(signal, type || undefined, cursor), [type]);
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(load);
  return (
    <>
      <HistoryView items={items} type={type} onType={onType}
        hasMore={hasMore} onMore={onMore} ready={!loading && !error} />
      {(loading || error) && <RequestState error={error ?? undefined} onRetry={onRetry} />}
    </>
  );
}

export default function HistoryClient() {
  const [type, setType] = useState<LedgerKind | "">("");
  return (
    <ParticipationView title="포인트 이력">
      <FilteredHistory key={type} type={type} onType={setType} />
    </ParticipationView>
  );
}
