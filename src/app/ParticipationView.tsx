import Link from "next/link";
import type { ReactNode } from "react";
import { withPod, type RequestError } from "@/lib/api/participation";

export const primary = "flex min-h-13 w-full items-center justify-center rounded-2xl bg-wemo-gradient-action px-4 py-3 text-center font-bold text-wemo-on-primary disabled:opacity-50";
export const input = "mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-wemo-border bg-wemo-card px-3 text-base font-medium focus:outline-wemo-primary";
export const secondary = "inline-flex min-h-11 items-center justify-center font-bold text-wemo-primary";

export function points(n: number) {
  return n.toLocaleString("ko-KR") + "P";
}

export function ParticipationView({ title, podId, createIntent, children }: {
  title: string; podId?: string | null; createIntent?: boolean; children: ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg space-y-5 px-5 pt-3 pb-12 wrap-anywhere break-keep text-wemo-ink sm:pt-8">
      <Link className="inline-flex min-h-11 items-center gap-2 font-semibold" href={createIntent ? "/pods/new" : podId ? "/pods/" + podId : "/pods"}>
        <span aria-hidden="true">‹</span>{createIntent ? "봉사팟 작성" : podId ? "봉사팟 상세" : "봉사팟 목록"}
      </Link>
      <h1 className="text-[1.65rem] leading-tight font-extrabold tracking-tight">{title}</h1>
      {children}
    </main>
  );
}

export function RequestState({ error, podId = null, createIntent, onRetry }: {
  error?: RequestError; podId?: string | null; createIntent?: boolean; onRetry: () => void;
}) {
  if (!error) return <p role="status">잠시만 기다려 주세요.</p>;
  const needProfile = ["UNAUTHENTICATED", "PROFILE_INCOMPLETE"].includes(error.code);
  return (
    <div role="alert" className="space-y-3">
      {needProfile ? (
        <>
          <p>동네를 설정한 뒤 이용해 주세요.</p>
          <Link href={createIntent ? "/onboarding?intent=create" : withPod("/onboarding", podId)} className={primary}>위모 시작하기</Link>
        </>
      ) : (
        <>
          <p>{error.message}</p>
          <button type="button" onClick={onRetry} className={secondary}>다시 시도</button>
        </>
      )}
    </div>
  );
}

export function DepositGuide() {
  return (
    <div className="space-y-1 rounded-2xl bg-wemo-card p-4 text-sm leading-relaxed text-wemo-muted">
      <h2 className="font-bold text-wemo-ink">보증금은 어떻게 되나요?</h2>
      <p>최소 인원 미달로 취소되면 자동으로 전액 돌아와요. 참석이 확인되면 돌려받을 수 있고, 기관팟에서는 물품 기부도 선택할 수 있어요.</p>
      <p className="font-semibold text-wemo-primary">불참이 확인되면 보증금이 몰수돼요.</p>
      <p>모두 체험용 포인트로 처리되며 실제 결제나 환불은 없어요.</p>
    </div>
  );
}
