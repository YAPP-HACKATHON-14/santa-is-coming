import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { ChristmasGift } from "@/components/ChristmasGift";
import { points, secondary } from "@/app/ParticipationView";
import { PodTime } from "@/app/pods/PodListView";
import type { DonationTotals, Quote, Settlement } from "@/lib/api/settlement";

type BaseProps = { detail: Settlement; onRefresh: () => void };
type StepProps = BaseProps & { error?: string; refreshRequired: boolean; practice?: boolean };

export function DepositHeader({ detail }: Pick<BaseProps, "detail">) {
  return (
    <header className="space-y-1 rounded-2xl bg-wemo-gradient-soft p-5">
      <h2 className="font-bold">{detail.podTitle}</h2>
      {detail.organizationName && <p className="text-sm">{detail.organizationName}</p>}
      <p className="pt-3 text-2xl font-extrabold tabular-nums">보증금 {points(detail.deposit.amount)}</p>
      <p className="text-sm">사용 가능 잔액 <strong>{points(detail.pointBalance)}</strong></p>
    </header>
  );
}

const statusText = {
  HELD: "보증금을 보관 중이에요.",
  RETURNED: "포인트 반환이 완료됐어요.",
  FORFEITED: "불참으로 확인되어 보증금이 몰수됐어요.",
  DONATED: "물품 기부가 완료됐어요.",
  RETURNABLE: "보증금 상태를 다시 확인해 주세요.",
};

export function ResultView({ detail, onRefresh }: BaseProps) {
  const { status, role, podId } = detail.deposit;
  const creator = role === "CREATOR";
  return (
    <>
      <p className="text-lg font-bold" role="status">{statusText[status]}</p>
      {status === "HELD" && <button className={secondary} type="button" onClick={onRefresh}>상태 다시 확인하기</button>}
      {detail.donationId ? (
        <ButtonLink className="w-full" href={"/donations/" + detail.donationId}>기부 증빙 보기</ButtonLink>
      ) : <ButtonLink className="w-full" href="/wallet">포인트 지갑 보기</ButtonLink>}
      <div className="flex flex-wrap justify-between gap-x-3">
        <Link className={secondary} href={creator ? "/my-pods" : "/applications"}>{creator ? "모집" : "신청"} 내역으로</Link>
        {detail.canReview && <Link className={secondary} href={"/pods/" + podId + "/review"}>후기 남기기</Link>}
      </div>
    </>
  );
}

type ChooseProps = StepProps & {
  counts: Record<string, number>;
  selected: number;
  quoting: boolean;
  onChange: (id: string, quantity: number) => void;
  onReturn: () => void;
  onQuote: () => void;
};

const counter = "size-11 rounded-full bg-wemo-blue-50 text-xl font-bold text-wemo-info disabled:opacity-40";

export function ChooseView({ detail, counts, selected, quoting, error, refreshRequired, practice, onChange, onQuote, onReturn, onRefresh }: ChooseProps) {
  return (
    <>
      {detail.canReturn && !(practice && detail.canDonate) && (
        <Button className="w-full" onClick={onReturn} disabled={quoting || refreshRequired}>보증금 전액 돌려받기</Button>
      )}
      {detail.canDonate && (
        <section className="space-y-3">
          <div className="flex items-center gap-3">
            <ChristmasGift className="size-12 shrink-0" />
            <div>
              <h2 className="text-xl font-extrabold tracking-tight">기관 위시리스트</h2>
              <p className="mt-1 text-sm text-wemo-muted">기부할 물품을 골라 주세요.</p>
            </div>
          </div>
          <ul className="divide-y divide-wemo-border">
            {detail.wishlist.map(({ id, name, pricePoints }) => {
              const count = counts[id] ?? 0;
              return (
                <li key={id} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0">
                    <h3 className="font-bold">{name}</h3>
                    <p className="text-sm text-wemo-muted">{points(pricePoints)}</p>
                  </div>
                  <div role="group" aria-label={name + " 수량"} className="flex shrink-0 items-center">
                    <button type="button" className={counter} aria-label={name + " 수량 줄이기"}
                      disabled={!count || quoting || refreshRequired} onClick={() => onChange(id, count - 1)}>−</button>
                    <output className="w-10 text-center font-bold tabular-nums">{count}</output>
                    <button type="button" className={counter} aria-label={name + " 수량 늘리기"}
                      disabled={count >= 99 || (!count && selected >= 50) || quoting || refreshRequired}
                      onClick={() => onChange(id, count + 1)}>+</button>
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="text-sm text-wemo-muted">다음 화면에서 배달비를 포함한 총액을 확인할 수 있어요.</p>
          {error && <p className="text-wemo-primary" role="alert">{error}</p>}
          {refreshRequired ? <Button className="w-full" onClick={onRefresh}>최신 상태 확인하기</Button>
            : <Button className="w-full" disabled={quoting || !selected} onClick={onQuote}>
              {quoting ? "총액을 확인하고 있어요…" : "기부 총액 확인하기"}
            </Button>}
        </section>
      )}
      {!detail.canDonate && detail.organizationName && (
        <p className="text-sm text-wemo-muted">지금은 이 기관의 위시리스트에 기부할 수 있는 물품이 없어요.</p>
      )}
      {!practice && <p className="text-sm text-wemo-muted">체험용 포인트를 사용해요. 실제 결제나 배송은 없어요.</p>}
      {practice ? (
        detail.canReturn && detail.canDonate && <button className={secondary + " w-full"} type="button" onClick={onReturn}>보증금 전액 돌려받기</button>
      ) : <Link className={secondary} href="/applications">신청 내역으로</Link>}
    </>
  );
}

function QuoteSummary({ detail, quote }: { detail: Settlement; quote: DonationTotals }) {
  const difference = quote.differencePoints;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">기부 금액</h2>
      <ul className="space-y-2">
        {quote.items.map(({ itemId, quantity, unitPoints }) => (
          <li className="flex items-center justify-between gap-3" key={itemId}>
            <div>
              <strong>{detail.wishlist.find((item) => item.id === itemId)?.name}</strong>
              <p className="text-sm text-wemo-muted">{points(unitPoints)} × {quantity}개</p>
            </div>
            <span className="shrink-0 tabular-nums">{points(unitPoints * quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="grid grid-cols-[1fr_auto] gap-2 border-t border-wemo-border pt-3 [&_dd]:text-right [&_dd]:tabular-nums">
        <dt>물품 합계</dt><dd>{points(quote.itemTotal)}</dd>
        <dt>배달비 (수수료)</dt><dd>{points(quote.deliveryFee)}</dd>
        <dt className="font-bold">총 기부 금액</dt><dd className="font-extrabold">{points(quote.totalPoints)}</dd>
      </dl>
      {difference > 0 ? (
        <p className="rounded-xl bg-wemo-orange-50 p-4 font-semibold text-wemo-orange-900">
          보증금 외에 지갑에서 <strong className="font-extrabold text-wemo-primary">{points(difference)}</strong>를 추가로 사용해요.
        </p>
      ) : (
        <p className="rounded-xl bg-wemo-blue-50 p-4 font-semibold text-wemo-blue-900">
          {difference === 0 ? "보증금으로 전액 기부해요." : "남는 " + points(-difference) + "를 지갑으로 돌려드려요."}
        </p>
      )}
    </section>
  );
}

type ConfirmProps = StepProps & {
  balanceAfter: number;
  busy: boolean;
  retrying: boolean;
  onBack: () => void;
  onConfirm: () => void;
} & (
  | { practice: true; quote: DonationTotals | null; shortfall?: never; onCharge?: never }
  | { practice?: false; quote: Quote | null; shortfall: number; onCharge: () => void }
);

export function ConfirmView({
  detail, quote, shortfall, balanceAfter, busy, retrying, error, refreshRequired, practice, onCharge, onRefresh, onBack, onConfirm,
}: ConfirmProps) {
  return (
    <>
      {quote ? <QuoteSummary detail={detail} quote={quote} /> : (
        <section className="space-y-2">
          <h2 className="text-xl font-bold">보증금 전액을 돌려받을까요?</h2>
          <p>포인트 지갑에 {points(detail.deposit.amount)}가 돌아와요.</p>
          {detail.canDonate && <p>돌려받은 뒤에는 이 보증금으로 기부할 수 없어요.</p>}
        </section>
      )}
      {!practice && quote && <p className="text-sm text-wemo-muted"><PodTime value={quote.expiresAt} />까지 유효해요.</p>}
      {!shortfall && !refreshRequired && <p className="font-bold">정산 후 예상 잔액 {points(balanceAfter)}</p>}
      {!practice && <p className="text-sm text-wemo-muted">체험용 포인트를 사용해요. 실제 결제나 배송은 없어요.</p>}
      {error && <p className="font-semibold text-wemo-primary" role="alert">{error}</p>}
      {refreshRequired ? (
        <Button className="w-full" onClick={onRefresh}>최신 상태 확인하기</Button>
      ) : (
        <div className="space-y-2">
          {!practice && shortfall > 0 ? (
            <>
              <p role="status" className="font-semibold text-wemo-primary">기부하려면 <strong>{points(shortfall)}</strong>가 더 필요해요.</p>
              <ButtonLink className="w-full" href={"/wallet?depositId=" + detail.deposit.id} onClick={onCharge}>포인트 충전하기</ButtonLink>
            </>
          ) : <Button className="w-full" onClick={onConfirm} disabled={busy}>
            {busy ? "처리 중…" : retrying ? "같은 내용으로 다시 시도" : quote ? "물품 기부 확정하기" : "반환 확정하기"}
          </Button>}
          <button className={secondary + " w-full"} type="button" disabled={busy} onClick={retrying ? onRefresh : onBack}>
            {retrying ? "정산 결과 다시 확인하기" : quote ? "수량 다시 선택하기" : "돌아가기"}
          </button>
        </div>
      )}
    </>
  );
}
