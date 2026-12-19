import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { DepositGuide, input, points, secondary } from "../ParticipationView";

type WalletProps = {
  balance: number;
  held: number;
  rate: number;
  podTitle?: string;
  createIntent?: boolean;
  shortfall: number;
  applyHref: string | null;
  settlementHref?: string;
  blockedReason: string | null;
  verifyHref: string | null;
  mode: "charge" | "refund";
  amount: string;
  valid: boolean;
  limit: number;
  busy: boolean;
  retrying: boolean;
  error?: string;
  credited: number | null;
  refundRequested: number | null;
  onAmountChange: (value: string) => void;
  onModeChange: (mode: "charge" | "refund") => void;
  onSubmit: () => void;
};

export default function WalletView({
  balance, held, rate, podTitle, createIntent, shortfall, applyHref, settlementHref, blockedReason, verifyHref,
  mode, amount, valid, limit, busy, retrying, error, credited, refundRequested,
  onAmountChange, onModeChange, onSubmit,
}: WalletProps) {
  const charge = mode === "charge";
  return (
    <>
      <section className="rounded-2xl bg-wemo-gradient-soft p-5">
        <h2 className="text-sm font-semibold">사용 가능 잔액</h2>
        <p className="mt-1 text-3xl font-extrabold tabular-nums">{points(balance)}</p>
        <p className="mt-3 text-sm">보증금으로 묶인 포인트 <strong>{points(held)}</strong></p>
      </section>
      <div role="status" className="space-y-1 font-bold text-wemo-primary empty:hidden">
        {!!credited && <p>{points(credited)} 충전이 완료됐어요.</p>}
        {refundRequested !== null && <p>{points(refundRequested)} 환불 요청을 기록했어요. 잔액은 그대로예요.</p>}
      </div>
      {settlementHref && (
        <section className="space-y-2">
          <p className="text-sm">충전만으로 기부가 확정되지는 않아요. 정산 화면에서 물품과 금액을 다시 확인해 주세요.</p>
          <ButtonLink href={settlementHref} className="w-full">보증금 정산으로 돌아가기</ButtonLink>
        </section>
      )}
      {podTitle && (
        <section className="space-y-2">
          <h2 className="font-bold">{podTitle}</h2>
          {blockedReason ? <p role="alert">{blockedReason}</p> : shortfall > 0 ? (
            <p>{createIntent ? "등록" : "신청"}에 <strong className="text-wemo-primary">{points(shortfall)}</strong>가 더 필요해요.</p>
          ) : applyHref && <ButtonLink href={applyHref} className="w-full">{createIntent ? "봉사팟 작성으로 돌아가기" : "신청 계속하기"}</ButtonLink>}
        </section>
      )}
      {!blockedReason && (
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
          <fieldset disabled={busy || retrying} className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 rounded-xl border border-wemo-border bg-wemo-card p-1 text-sm font-bold">
              {(["charge", "refund"] as const).map((item) => (
                <button type="button" key={item} aria-pressed={mode === item} onClick={() => onModeChange(item)}
                  className="min-h-11 rounded-lg aria-pressed:bg-wemo-orange-100 aria-pressed:text-wemo-orange-800">
                  {item === "charge" ? "포인트 충전" : "환불 요청"}
                </button>
              ))}
            </div>
            {verifyHref ? <p>첫 충전 전에 가상 정보로 한 번만 인증해 주세요.</p> : (
              <>
                {charge && (
                  <div className="grid grid-cols-3 gap-2 text-sm font-semibold">
                    {[10000, 20000, 50000].map((choice) => (
                      <button key={choice} type="button" aria-pressed={amount === String(choice)}
                        className="min-h-11 rounded-xl border border-wemo-border bg-wemo-card aria-pressed:border-wemo-primary aria-pressed:text-wemo-primary"
                        onClick={() => onAmountChange(String(choice))}>
                        {choice.toLocaleString("ko-KR")}원
                      </button>
                    ))}
                  </div>
                )}
                <label className="block font-bold">
                  {charge ? "충전 금액 직접 입력 (원)" : "환불 요청 포인트 (P)"}
                  <input className={input} inputMode="numeric" value={amount} placeholder="0" required
                    aria-invalid={!!amount && !valid} onChange={(event) => onAmountChange(event.target.value)} />
                </label>
                <p className="text-sm text-wemo-muted">
                  {charge ? "1원에 " + points(rate) + " · 최대 " + limit.toLocaleString("ko-KR") + "원까지 충전할 수 있어요."
                    : "사용 가능한 잔액 내에서만 요청할 수 있어요. 요청 기록만 남고 잔액은 바뀌지 않아요."}
                </p>
                {amount && !valid && <p role="alert" className="text-wemo-primary">한도 내에서 1 이상의 정수를 입력해 주세요.</p>}
              </>
            )}
          </fieldset>
          {createIntent
            ? <p className="text-sm text-wemo-muted">체험용 포인트예요. 충전하면 작성 화면으로 바로 돌아가요. 직접 등록할 때만 보증금이 예치돼요.</p>
            : <DepositGuide />}
          {error && <p role="alert" className="text-wemo-primary">{error}</p>}
          {verifyHref ? <ButtonLink href={verifyHref} className="w-full">모의 본인인증 하기</ButtonLink> : (
            <Button className="w-full" type="submit" disabled={!valid || busy}>
              {busy ? "처리 중…" : retrying ? "다시 시도" : charge ? "모의 결제로 충전하기" : "모의 환불 요청하기"}
            </Button>
          )}
        </form>
      )}
      <Link className={secondary + " mr-5"} href="/history">포인트 이력 보기</Link>
      <Link className={secondary} href="/applications">내 신청 내역 보기</Link>
    </>
  );
}
