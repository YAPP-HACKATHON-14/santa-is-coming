import { Button, ButtonLink } from "@/components/Button";
import type { PodDetail } from "@/lib/api/pods";
import { DepositGuide, points } from "@/app/ParticipationView";
import { PodTime } from "../../PodListView";

type ApplyProps = {
  pod: PodDetail;
  balance: number;
  canReview: boolean;
  shortfall: number;
  busy: boolean;
  retrying: boolean;
  nextHref: string | null;
  nextLabel: string;
  error: string | null;
  onApply: () => void;
};

export default function ApplyView({
  pod, balance, canReview, shortfall, busy, retrying, nextHref, nextLabel, error, onApply,
}: ApplyProps) {
  return (
    <>
      <section className="rounded-2xl bg-wemo-gradient-soft p-5">
        <h2 className="text-lg font-bold">{pod.title}</h2>
        <p className="mt-2 text-sm"><PodTime value={pod.startsAt} /> · {pod.place}</p>
        {canReview && (
          <dl className="mt-5 grid grid-cols-[1fr_auto] gap-2 border-t border-wemo-border pt-4 tabular-nums [&_dd]:text-right [&_dd]:font-bold">
            <dt>사용 가능</dt><dd>{points(balance)}</dd>
            <dt>맡길 보증금</dt><dd>{points(pod.depositPoints)}</dd>
            {shortfall > 0 ? (
              <><dt>부족한 포인트</dt><dd className="text-wemo-primary">{points(shortfall)}</dd></>
            ) : (
              <><dt>신청 후 잔액</dt><dd>{points(balance - pod.depositPoints)}</dd></>
            )}
          </dl>
        )}
      </section>
      {canReview && <DepositGuide />}
      {error && <p role="alert" className="font-semibold text-wemo-primary">{error}</p>}
      {pod.eligibility === "AGE_RESTRICTED" && pod.ageLimit.type !== "NONE" && <p>{pod.ageLimit.reason}</p>}
      {nextHref ? <ButtonLink href={nextHref} className="w-full">{nextLabel}</ButtonLink> : (
        <Button type="button" className="w-full" disabled={busy} onClick={onApply}>
          {busy ? "신청 중…" : retrying ? "다시 시도" : points(pod.depositPoints) + " 맡기고 신청하기"}
        </Button>
      )}
    </>
  );
}
