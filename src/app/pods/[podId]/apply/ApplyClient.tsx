"use client";

import { useCallback, useState } from "react";
import { useParticipationData, useParticipationWrite } from "@/hooks/useParticipation";
import { getPod } from "@/lib/api/pods";
import { getWallet, withPod } from "@/lib/api/participation";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import ApplyView from "./ApplyView";

export default function ApplyClient({ podId }: { podId: string }) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [pod, wallet] = await Promise.all([getPod(podId, signal), getWallet(signal)]);
    if ("error" in pod) return pod;
    if ("error" in wallet) return wallet;
    return { data: { pod: pod.data, balance: wallet.data.pointBalance } };
  }, [podId]);
  const { result, onRetry } = useParticipationData(load);
  const { submit, error, busy, retrying } = useParticipationWrite();
  const [done, setDone] = useState(false);

  async function onApply() {
    const response = await submit({ type: "apply", podId });
    if (response && ("data" in response || response.error.code === "ALREADY_APPLIED")) {
      setDone(true);
      window.location.replace("/pods/" + encodeURIComponent(podId) + ("data" in response ? "?applied=1" : ""));
    }
  }

  const data = result && "data" in result ? result.data : null;
  const shortfall = error?.shortfallPoints ?? (data ? Math.max(0, data.pod.depositPoints - data.balance) : 0);
  const needsVerification = data?.pod.eligibility === "NEEDS_VERIFICATION" || error?.code === "NEEDS_VERIFICATION";
  const eligible = data?.pod.eligibility === "AVAILABLE" && !data.pod.hasApplied && data.pod.status === "RECRUITING";
  const blocked = !eligible || (!!error && !retrying && error.code !== "INSUFFICIENT_POINTS");
  const nextHref = needsVerification ? withPod("/verify", podId)
    : blocked ? "/pods/" + podId
    : shortfall > 0 || error?.code === "INSUFFICIENT_POINTS" ? withPod("/wallet", podId) : null;

  return (
    <ParticipationView title="신청 확인" podId={podId}>
      {data ? (
        <ApplyView {...data} canReview={!needsVerification && !blocked} shortfall={shortfall} busy={busy || done} retrying={retrying}
          nextHref={nextHref} nextLabel={needsVerification ? "모의 본인인증 하기" : blocked ? "상세로 돌아가기" : "포인트 충전하기"}
          error={error?.message ?? data.pod.eligibilityReason} onApply={onApply} />
      ) : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} podId={podId} />}
    </ParticipationView>
  );
}
