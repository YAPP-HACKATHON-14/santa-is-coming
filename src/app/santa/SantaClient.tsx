"use client";

import { useCallback, useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { ParticipationView, points } from "@/app/ParticipationView";
import { ChooseView, ConfirmView, DepositHeader } from "@/app/deposits/[depositId]/SettlementView";
import DonationView from "@/app/donations/[donationId]/DonationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { getPod } from "@/lib/api/pods";
import type { DonationDetail, Quote, Settlement } from "@/lib/api/settlement";
import { practiceDonation, practiceProofs, practiceQuote, practiceSettlement } from "./experience";

export default function SantaClient({ podId }: { podId: string | null }) {
  return podId ? <PodPractice podId={podId} /> : <Practice initial={practiceSettlement()} />;
}

function PodPractice({ podId }: { podId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(
    (signal) => getPod(podId, signal), [podId],
  ));
  if (result && "data" in result) return <Practice initial={practiceSettlement(result.data)} podId={podId} />;
  return (
    <ParticipationView title="봉사 완료 체험">
      {!result ? <p role="status">봉사팟을 불러오고 있어요.</p> : (
        <>
          <p role="alert">{result.error.message}</p>
          <Button className="w-full" onClick={onRetry}>다시 시도</Button>
          <SampleLink />
        </>
      )}
    </ParticipationView>
  );
}

function SampleLink() {
  return <ButtonLink className="w-full" href="/santa">예시 기관팟에서 선물 고르기</ButtonLink>;
}

type Step =
  | { kind: "choose" }
  | { kind: "confirm"; quote: Quote | null }
  | { kind: "returned" }
  | { kind: "gift"; donation: DonationDetail };

// All transitions below are local to this component. The real settlement client never runs here.
function Practice({ initial, podId }: { initial: Settlement; podId?: string }) {
  const [step, setStep] = useState<Step>({ kind: "choose" });
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [balance, setBalance] = useState(initial.pointBalance);
  const [expired, setExpired] = useState(false);
  const [proofVersion, setProofVersion] = useState(0);
  const detail = { ...initial, pointBalance: balance };
  const quote = step.kind === "confirm" ? step.quote : null;
  const balanceAfter = balance + (quote ? -quote.differencePoints : detail.deposit.amount);
  const selected = detail.wishlist.filter(item => counts[item.id] > 0).length;

  function move(next: Step) {
    setStep(next);
    window.scrollTo(0, 0);
  }

  function reset() {
    setCounts({});
    setBalance(initial.pointBalance);
    setExpired(false);
    move({ kind: "choose" });
  }

  function review() {
    if (!selected || !detail.canDonate) return;
    setExpired(false);
    move({ kind: "confirm", quote: practiceQuote(detail, counts) });
  }

  function confirm(now: number) {
    if (step.kind !== "confirm" || balanceAfter < 0) return;
    if (!quote) return move({ kind: "returned" });
    if (Date.parse(quote.expiresAt) <= now) {
      setExpired(true);
      return move({ kind: "choose" });
    }
    move({ kind: "gift", donation: practiceDonation(detail, quote) });
  }

  const title = step.kind === "gift" ? "산타의 선물이 도착했어요" : step.kind === "returned"
    ? "보증금을 돌려받았어요" : step.kind === "confirm" ? "보증금 정산 체험" : "봉사 완료 체험";
  return (
    <ParticipationView title={title} podId={podId}>
      <p role="status" className="text-sm leading-relaxed text-wemo-muted">
        <strong className="text-wemo-primary">모의 참석 완료</strong> · {detail.canDonate ? "물품과 포인트는 예시예요." : "체험용 포인트예요."}
        {" "}실제 출석과 지갑은 바뀌지 않아요.
      </p>
      {step.kind === "gift" ? (
        <DonationView key={proofVersion} donation={step.donation} proofs={practiceProofs(step.donation)}
          onRefresh={() => setProofVersion(version => version + 1)} onReplay={reset} />
      ) : step.kind === "returned" ? (
        <>
          <section className="space-y-2 rounded-2xl bg-wemo-gradient-soft p-5">
            <h2 className="font-bold">{detail.podTitle}</h2>
            <p className="text-xl font-extrabold">반환 완료 +{points(detail.deposit.amount)}</p>
            <p>체험 지갑 잔액 {points(balanceAfter)}</p>
          </section>
          {!detail.canDonate && <SampleLink />}
          <Button className="w-full" onClick={reset}>다시 체험하기</Button>
        </>
      ) : (
        <>
          <DepositHeader detail={detail} />
          {step.kind === "choose" ? (
            <>
              {!detail.organizationName && <p>개인팟에서는 보증금 전액을 돌려받을 수 있어요.</p>}
              <ChooseView practice detail={detail} counts={counts} selected={selected} quoting={false}
                refreshRequired={false} onRefresh={reset} onQuote={review}
                error={expired ? "견적이 만료됐어요. 기부 금액을 다시 확인해 주세요." : undefined}
                onReturn={() => move({ kind: "confirm", quote: null })}
                onChange={(id, quantity) => {
                  if (Number.isInteger(quantity) && quantity >= 0 && quantity <= 99) {
                    setCounts(current => ({ ...current, [id]: quantity }));
                  }
                }} />
              {!detail.canDonate && <SampleLink />}
            </>
          ) : (
            <ConfirmView practice detail={detail} quote={quote} busy={false} retrying={false} refreshRequired={false}
              balanceAfter={balanceAfter} shortfall={Math.max(0, -balanceAfter)} onRefresh={reset}
              onCharge={() => { if (quote) setBalance(quote.differencePoints); }}
              onBack={() => move({ kind: "choose" })} onConfirm={() => confirm(Date.now())} />
          )}
        </>
      )}
    </ParticipationView>
  );
}
