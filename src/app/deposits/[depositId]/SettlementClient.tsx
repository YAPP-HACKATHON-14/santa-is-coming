"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import type { RequestError } from "@/lib/api/participation";
import {
  donate, getSettlement, quoteDonation, returnDeposit,
  type DonationResult, type Quote, type Settled, type Settlement,
} from "@/lib/api/settlement";
import { ChooseView, ConfirmView, DepositHeader, ResultView } from "./SettlementView";

export default function SettlementClient({ depositId }: { depositId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(
    (signal) => getSettlement(depositId, signal), [depositId],
  ));
  const detail = result && "data" in result ? result.data : null;
  return (
    <ParticipationView title="보증금 정산" podId={detail?.deposit.podId}>
      {detail ? <SettlementForm initial={detail} onRefresh={onRetry} />
        : <RequestState error={result && "error" in result ? result.error : undefined} onRetry={onRetry} />}
    </ParticipationView>
  );
}

// Only remember quantities when leaving to charge. A fresh quote is always required afterwards.
function savedQuantities(detail: Settlement, key: string) {
  const restored: Record<string, number> = {};
  if (!detail.canDonate) return restored;
  try {
    const items = JSON.parse(sessionStorage.getItem(key) ?? "{}");
    for (const { id } of detail.wishlist) {
      const count = items?.[id];
      if (Number.isInteger(count) && count > 0 && count <= 99) restored[id] = count;
    }
  } catch { /* Storage is optional. */ }
  return restored;
}

const staleErrors = new Set([
  "ALREADY_SETTLED", "NOT_RETURNABLE", "DONATION_DISABLED", "INVALID_ITEM", "QUOTE_CHANGED", "INVALID_STATE",
]);

function SettlementForm({ initial, onRefresh }: { initial: Settlement; onRefresh: () => void }) {
  const router = useRouter();
  const id = initial.deposit.id;
  const storageKey = "wemo:donate:" + id;
  const [detail, setDetail] = useState(initial);
  const [counts, setCounts] = useState(() => savedQuantities(initial, storageKey));
  const [confirmation, setConfirmation] = useState<"return" | Quote | null>(null);
  const [quoteError, setQuoteError] = useState<RequestError | null>(null);
  const [quoting, setQuoting] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const active = useRef(true);
  const { busy, retrying, error, clearError, submit } = usePodActivityWrite<Settled | DonationResult>();
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      pending.current?.abort();
    };
  }, []);

  const items = detail.wishlist.flatMap((item) => {
    const quantity = counts[item.id] ?? 0;
    return quantity ? [{ itemId: item.id, quantity }] : [];
  });

  function persistCounts(save: boolean) {
    try {
      if (save) sessionStorage.setItem(storageKey, JSON.stringify(counts));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Settlement still works without browser storage. */ }
  }

  async function requestQuote() {
    if (pending.current || !detail.canDonate || !items.length || items.length > 50) return;
    const controller = new AbortController();
    pending.current = controller;
    setQuoting(true);
    setQuoteError(null);
    const response = await quoteDonation(id, items, controller.signal);
    if (controller.signal.aborted) return;
    pending.current = null;
    setQuoting(false);
    if ("error" in response) return setQuoteError(response.error);
    setConfirmation(response.data);
  }

  async function confirm() {
    if (!confirmation || busy) return;
    const updated = await submit((key) => confirmation === "return"
      ? returnDeposit(id, key) : donate(id, confirmation.quoteId, key));
    if (!updated || !active.current) return;

    persistCounts(false);
    const donationId = "donationId" in updated ? updated.donationId : null;
    setDetail({ ...detail, deposit: updated.deposit, pointBalance: updated.pointBalance,
      canReturn: false, canDonate: false, donationId });
    setConfirmation(null);
    if (donationId) router.replace("/donations/" + encodeURIComponent(donationId));
  }

  const quote = confirmation === "return" ? null : confirmation;
  const balanceAfter = detail.pointBalance + (quote ? -quote.differencePoints : detail.deposit.amount);
  const shortfall = error?.shortfallPoints ?? Math.max(0, -balanceAfter);
  return (
    <>
      <DepositHeader detail={detail} />
      {!detail.canReturn && !detail.canDonate ? <ResultView detail={detail} onRefresh={onRefresh} />
        : confirmation ? (
          <ConfirmView
            detail={detail} quote={quote} busy={busy} retrying={retrying} error={error?.message}
            refreshRequired={!!error && staleErrors.has(error.code)}
            shortfall={shortfall} balanceAfter={balanceAfter}
            onCharge={() => persistCounts(true)} onRefresh={onRefresh}
            onConfirm={confirm} onBack={() => { setConfirmation(null); clearError(); }}
          />
        ) : (
          <ChooseView
            detail={detail} counts={counts} quoting={quoting} selected={items.length}
            error={quoteError?.message} refreshRequired={!!quoteError && staleErrors.has(quoteError.code)}
            onRefresh={onRefresh} onReturn={() => { setQuoteError(null); setConfirmation("return"); }}
            onQuote={requestQuote}
            onChange={(itemId, quantity) => {
              if (quoting || quantity < 0 || quantity > 99 || !Number.isInteger(quantity)) return;
              setQuoteError(null);
              setCounts((current) => ({ ...current, [itemId]: quantity }));
            }}
          />
        )}
    </>
  );
}
