"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getPod, type PodDetail } from "@/lib/api/pods";
import PodDetailView from "./PodDetailView";

export default function PodDetailClient({ id }: { id: string }) {
  const query = useSearchParams();
  const [pod, setPod] = useState<PodDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    getPod(id, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if ("data" in result) setPod(result.data);
      else if (result.error.code === "NOT_FOUND") setNotFound(true);
      else setError(result.error.message);
    });
    return () => controller.abort();
  }, [id, attempt]);

  const filters = new URLSearchParams();
  for (const name of ["region", "organizerType"]) {
    const value = query.get(name);
    if (value !== null) filters.set(name, value);
  }
  return (
    <PodDetailView
      pod={pod}
      error={error}
      notFound={notFound}
      loading={!pod && !notFound && !error}
      backHref={filters.size ? "/pods?" + filters : "/pods"}
      onRetry={() => {
        setError(null);
        setAttempt((current) => current + 1);
      }}
    />
  );
}
