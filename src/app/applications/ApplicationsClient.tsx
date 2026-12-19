"use client";

import { useEffect, useState } from "react";
import { getApplications, type Application, type RequestError } from "@/lib/api/participation";
import { ParticipationView, RequestState } from "../ParticipationView";
import ApplicationsView from "./ApplicationsView";

export default function ApplicationsClient() {
  const [items, setItems] = useState<Application[]>([]);
  const [request, setRequest] = useState<{ cursor?: string }>({});
  const [next, setNext] = useState<string | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    getApplications(controller.signal, request.cursor).then((result) => {
      if (controller.signal.aborted) return;
      if ("error" in result) setError(result.error);
      else {
        setItems((current) => request.cursor ? [...current, ...result.data] : result.data);
        setNext(result.nextCursor ?? null);
      }
      setLoading(false);
    });
    return () => controller.abort();
  }, [request]);

  function load(cursor?: string) {
    if (loading) return;
    setLoading(true);
    setError(null);
    setRequest({ cursor });
  }

  return (
    <ParticipationView title="내 신청 내역">
      {(!loading && !error || items.length > 0) && (
        <ApplicationsView items={items} hasMore={!!next && !error && !loading} onMore={() => load(next ?? undefined)} />
      )}
      {(loading || error) && <RequestState error={error ?? undefined} onRetry={() => load(request.cursor)} />}
    </ParticipationView>
  );
}
