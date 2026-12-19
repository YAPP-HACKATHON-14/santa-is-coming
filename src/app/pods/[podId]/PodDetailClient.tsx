"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getPod, type PodDetail } from "@/lib/api/pods";
import { podActivityLink } from "@/lib/api/pod-links";
import { getWallet, withPod } from "@/lib/api/participation";
import PodDetailView from "./PodDetailView";

function applicationLink(pod: PodDetail | null) {
  if (!pod) return null;
  if (pod.hasApplied || pod.canManageAttendance) return podActivityLink(pod, pod.canManageAttendance);
  if (pod.status !== "RECRUITING") return null;
  switch (pod.eligibility) {
    case "LOGIN_REQUIRED": return { href: withPod("/onboarding", pod.id), label: "위모 시작하고 신청하기" };
    case "NEEDS_VERIFICATION": return { href: withPod("/verify", pod.id), label: "본인인증하고 신청하기" };
    case "AVAILABLE": return { href: "/pods/" + encodeURIComponent(pod.id) + "/apply", label: "신청하기" };
    default: return null;
  }
}

export default function PodDetailClient({ id }: { id: string }) {
  const query = useSearchParams();
  const [pod, setPod] = useState<PodDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [balance, setBalance] = useState<number | null>(null);
  const [showApplied, setShowApplied] = useState(false);

  useEffect(() => {
    if (!showApplied) return;
    const timer = window.setTimeout(() => setShowApplied(false), 4000);
    return () => window.clearTimeout(timer);
  }, [showApplied]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function loadDetail() {
      const result = await getPod(id, signal);
      if (signal.aborted) return;
      if ("error" in result) {
        if (result.error.code === "NOT_FOUND") setNotFound(true);
        else setError(result.error.message);
        return;
      }
      const detail = result.data;
      // Consume the return marker once. The pod response determines the actual status.
      const url = new URL(window.location.href);
      if (url.searchParams.get("applied") === "1") {
        url.searchParams.delete("applied");
        window.history.replaceState(null, "", url);
        setShowApplied(detail.hasApplied && detail.status === "RECRUITING");
      }
      if (!detail.hasApplied && !detail.canManageAttendance) return setPod(detail);

      // Wallet reads advance due recruitment and attendance. Use the DB's resulting state.
      const refresh = (detail.status === "RECRUITING" && Date.parse(detail.recruitDeadline) <= Date.now())
        || detail.status === "CONFIRMED" || detail.status === "AWAITING_ATTENDANCE";
      if (!refresh) setPod(detail);
      const wallet = await getWallet(signal);
      if (signal.aborted) return;
      if ("data" in wallet) setBalance(wallet.data.pointBalance);
      if (!refresh) return;
      if ("error" in wallet) return setError(wallet.error.message);
      const updated = await getPod(id, signal);
      if (signal.aborted) return;
      if ("data" in updated) setPod(updated.data);
      else setError(updated.error.message);
    }
    void loadDetail();
    return () => controller.abort();
  }, [id, attempt]);

  const source = query.get("from");
  const history = source === "applications" || source === "my-pods" ? source : null;
  const filters = new URLSearchParams();
  for (const name of ["region", "organizerType"]) {
    const value = query.get(name);
    if (value !== null) filters.set(name, value);
  }
  return (
    <PodDetailView
      pod={pod}
      applicationLink={applicationLink(pod)}
      balance={balance}
      showApplied={showApplied}
      onDismissApplied={() => setShowApplied(false)}
      error={error}
      notFound={notFound}
      loading={!pod && !notFound && !error}
      backHref={history ? "/" + history : filters.size ? "/pods?" + filters : "/pods"}
      backLabel={history === "applications" ? "내 신청 내역" : history ? "내가 만든 팟" : "봉사팟 목록"}
      onRetry={() => {
        setError(null);
        setAttempt((current) => current + 1);
      }}
    />
  );
}
