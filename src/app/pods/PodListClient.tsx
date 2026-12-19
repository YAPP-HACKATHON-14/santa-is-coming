"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { listPods, organizers, type PodCard, type Organizer } from "@/lib/api/pods";
import type { Me } from "@/lib/api/onboarding";
import PodListView from "./PodListView";

function filtersFor(region: string, organizer: Organizer | null) {
  const query = new URLSearchParams({ region });
  if (organizer) query.set("organizerType", organizer);
  return query.toString();
}

export default function PodListClient({ me }: { me: Me | null }) {
  const query = useSearchParams();
  const region = query.get("region")?.trim() ?? me?.region ?? "";
  const organizer = organizers.find((type) => type === query.get("organizerType")) ?? null;
  return (
    <FilteredList
      key={filtersFor(region, organizer)}
      nickname={me?.nickname ?? null}
      region={region}
      organizer={organizer}
    />
  );
}

function FilteredList({ nickname, region, organizer }: {
  nickname: string | null;
  region: string;
  organizer: Organizer | null;
}) {
  const filters = filtersFor(region, organizer);
  const [regionInput, setRegionInput] = useState(region);
  const [pods, setPods] = useState<PodCard[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [request, setRequest] = useState<{ cursor: string | null }>({ cursor: null });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listPods(filters, request.cursor, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if ("error" in result) setError(result.error.message);
      else {
        setPods((current) => request.cursor ? [...current, ...result.data] : result.data);
        setNext(result.nextCursor);
      }
      setBusy(false);
    });
    return () => controller.abort();
  }, [filters, request]);

  function fetchPage(cursor: string | null) {
    if (busy) return;
    setError(null);
    setBusy(true);
    setRequest({ cursor });
  }

  function filter(area: string, type: Organizer | null) {
    const updated = filtersFor(area, type);
    setRegionInput(area);
    if (updated === filters) return;
    window.history.replaceState(null, "", "?" + updated);
  }

  return (
    <PodListView
      nickname={nickname}
      region={region}
      regionInput={regionInput}
      organizerType={organizer}
      pods={pods}
      loading={busy && !request.cursor}
      loadingMore={busy && !!request.cursor}
      error={error}
      hasMore={!!next}
      onRegionChange={setRegionInput}
      onSearch={() => filter(regionInput.trim(), organizer)}
      onAllRegions={() => filter("", organizer)}
      onFilter={(value) => filter(region, value)}
      onRetry={() => fetchPage(request.cursor)}
      onMore={() => fetchPage(next)}
      detailHref={(id) => "/pods/" + encodeURIComponent(id) + "?" + filters}
    />
  );
}
