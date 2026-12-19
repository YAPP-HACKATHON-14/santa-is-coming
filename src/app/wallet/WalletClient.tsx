"use client";

import { useCallback, useEffect, useState } from "react";
import { useParticipationData, useParticipationWrite } from "@/hooks/useParticipation";
import { getMe } from "@/lib/api/onboarding";
import { getWallet, withPod } from "@/lib/api/participation";
import { getPod } from "@/lib/api/pods";
import { ParticipationView, RequestState } from "../ParticipationView";
import WalletView from "./WalletView";

export default function WalletClient({ podId, createIntent, depositId }: {
  podId: string | null; createIntent: boolean; depositId?: string | null;
}) {
  const load = useCallback(async (signal: AbortSignal) => {
    const [me, wallet, pod] = await Promise.all([
      getMe(signal), getWallet(signal), podId ? getPod(podId, signal) : null,
    ]);
    if ("error" in me) return me;
    if ("error" in wallet) return wallet;
    if (pod && "error" in pod) return pod;
    return { data: { wallet: wallet.data, verified: me.data.identityVerified, pod: pod?.data } };
  }, [podId]);
  const { result, onRetry } = useParticipationData(load);
  const write = useParticipationWrite();
  const [mode, setMode] = useState<"charge" | "refund">("charge");
  const [amount, setAmount] = useState<string | null>(null);
  const [credited, setCredited] = useState<number | null>(null);
  const [refunded, setRefunded] = useState<number | null>(null);
  const returningToEditor = createIntent && credited !== null;

  useEffect(() => {
    if (returningToEditor) window.location.replace("/pods/new");
  }, [returningToEditor]);

  if (!result || "error" in result) {
    return (
      <ParticipationView title="포인트 지갑" podId={podId} createIntent={createIntent}>
        {(credited != null || refunded != null) && <p role="status">요청이 완료됐어요. 최신 잔액을 확인해 주세요.</p>}
        <RequestState error={result?.error} podId={podId} createIntent={createIntent} onRetry={onRetry} />
      </ParticipationView>
    );
  }
  const { wallet, verified, pod } = result.data;
  const balance = wallet.pointBalance;
  const shortfall = Math.max(0, (createIntent ? wallet.creatorDepositPoints : pod?.depositPoints ?? 0) - balance);
  const neededWon = Math.ceil(shortfall / wallet.pointsPerWon);
  const charging = mode === "charge";
  const value = amount ?? (charging && neededWon ? String(neededWon) : "");
  const number = Number(value);
  const limit = charging ? 1_000_000 : Math.min(balance, 2_147_483_647);
  const valid = /^\d+$/.test(value) && number > 0 && number <= limit;
  const verify = !verified || write.error?.code === "NEEDS_VERIFICATION";
  const blocked = pod && pod.eligibility !== "AVAILABLE" && pod.eligibility !== "NEEDS_VERIFICATION";

  function reset(next: "charge" | "refund", value: string | null) {
    if (write.busy || write.retrying) return;
    setMode(next);
    setAmount(value);
    setRefunded(null);
    setCredited(null);
    write.clearError();
  }
  async function onSubmit() {
    if (returningToEditor || !valid || blocked || (charging && verify)) return;
    const response = await write.submit(charging
      ? { type: "charge", amountWon: number }
      : { type: "refund", points: number });
    if (!response || "error" in response) return;
    if ("creditedPoints" in response.data) {
      setCredited(response.data.creditedPoints);
      // The editor restores the draft and loads the latest balance, even for a partial charge.
      if (createIntent) return;
    } else if ("points" in response.data) {
      setRefunded(response.data.points);
    }
    setAmount("");
    // A replayed response contains the balance at the original request time.
    onRetry();
  }

  return (
    <ParticipationView title="포인트 지갑" podId={podId} createIntent={createIntent}>
      <WalletView
        settlementHref={depositId ? "/deposits/" + encodeURIComponent(depositId) : undefined}
        balance={balance} held={wallet.heldPoints} rate={wallet.pointsPerWon}
        createIntent={createIntent} podTitle={createIntent ? "개인팟 모집자 보증금" : pod?.title} shortfall={shortfall}
        applyHref={blocked || shortfall || verify ? null
          : createIntent ? "/pods/new" : pod ? "/pods/" + pod.id + "/apply" : null}
        blockedReason={blocked ? pod.eligibilityReason ?? "이 팟은 지금 신청할 수 없어요." : null}
        verifyHref={!verify || !charging ? null : createIntent ? "/verify?intent=create" : withPod("/verify", podId)}
        mode={mode} amount={value} valid={valid} limit={limit}
        busy={write.busy || returningToEditor} retrying={write.retrying} error={write.error?.message}
        credited={returningToEditor ? null : credited} refundRequested={refunded}
        onAmountChange={(next) => reset(mode, next)}
        onModeChange={(next) => reset(next, null)}
        onSubmit={onSubmit}
      />
    </ParticipationView>
  );
}
