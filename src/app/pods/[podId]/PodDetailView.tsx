import Link from "next/link";
import { WalletLink } from "@/components/WalletLink";
import { CompletionLink } from "@/components/CompletionLink";
import { ButtonLink } from "@/components/Button";
import { canPreviewCompletion } from "@/lib/api/pod-links";
import type { PodDetail } from "@/lib/api/pods";
import { PodLabels, PodTime } from "../PodListView";
import { points, secondary } from "@/app/ParticipationView";

const applicationStatus: Record<PodDetail["status"], string> = {
  RECRUITING: "신청 완료 · 성사 대기",
  CANCELLED: "모집이 취소됐어요.",
  CONFIRMED: "모집이 성사됐어요.",
  AWAITING_ATTENDANCE: "담당자의 출석 확인을 기다리고 있어요.",
  ATTENDANCE_CONFIRMED: "출석 확인이 끝났어요. 내 결과를 확인해 보세요.",
};

type PodDetailViewProps = {
  pod: PodDetail | null;
  applicationLink?: { href: string; label: string } | null;
  balance?: number | null;
  showApplied: boolean;
  onDismissApplied: () => void;
  loading: boolean;
  error: string | null;
  notFound: boolean;
  backHref: string;
  backLabel: string;
  onRetry: () => void;
};

function PodContent({ pod }: { pod: PodDetail }) {
  const age = pod.ageLimit;
  return (
    <article>
      <header className="rounded-2xl bg-wemo-gradient-soft p-5">
        <PodLabels pod={pod} closed={pod.eligibility === "CLOSED"} />
        <h1 className="mt-4 text-[1.65rem] leading-tight font-extrabold tracking-tight">{pod.title}</h1>
        <p className="mt-3 text-sm">
          <span className="mr-2 text-wemo-muted">모집자</span>
          <Link className="font-bold underline underline-offset-4" href={"/profiles/" + encodeURIComponent(pod.organizer.id)}>
            {pod.organizer.nickname} 프로필
          </Link>
        </p>
      </header>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 px-1 py-6 text-[0.95rem] font-semibold [&_dt]:font-normal [&_dt]:text-wemo-muted">
        <dt>봉사 일시</dt>
        <dd><PodTime value={pod.startsAt} /></dd>
        <dt>모임 장소</dt>
        <dd>{pod.place}</dd>
        <dt>모집 마감</dt>
        <dd><PodTime value={pod.recruitDeadline} /></dd>
        <dt>신청 인원</dt>
        <dd className="flex flex-wrap gap-x-2">
          <span>{pod.applicantCount}명 신청</span>
          {pod.status === "RECRUITING" && pod.eligibility !== "CLOSED" && pod.remainingSeats !== null && (
            <span className="text-wemo-primary">{pod.remainingSeats}자리 남음</span>
          )}
        </dd>
        <dt>모집 인원</dt>
        <dd>최소 {pod.minParticipants}명{pod.maxParticipants !== null && ` · 최대 ${pod.maxParticipants}명`}</dd>
        <dt>보증금</dt>
        <dd>{pod.depositPoints.toLocaleString("ko-KR")}P <span className="font-normal text-wemo-muted">(체험용 포인트)</span></dd>
      </dl>

      <section className="border-t border-wemo-border py-6">
        <h2 className="text-lg font-bold">함께할 활동</h2>
        <p className="mt-2 leading-relaxed whitespace-pre-wrap">{pod.description}</p>
        {pod.targetInfo && (
          <>
            <h3 className="mt-5 font-bold">봉사 대상</h3>
            <p className="mt-1 whitespace-pre-wrap">{pod.targetInfo}</p>
          </>
        )}
      </section>

      <section className="border-t border-wemo-border pt-6">
        <h2 className="text-lg font-bold">참여 조건</h2>
        <p className="mt-2">
          {age.type === "NONE" ? "나이 제한 없음" : age.type === "ADULT_ONLY"
            ? "성인만 참여할 수 있어요." : `${age.min}세부터 ${age.max}세까지 참여할 수 있어요.`}
        </p>
        {age.type !== "NONE" && <p className="mt-1 whitespace-pre-wrap text-wemo-muted">{age.reason}</p>}
        {!pod.hasApplied && pod.eligibilityReason && (
          <p className="mt-3 font-semibold text-wemo-primary">{pod.eligibilityReason}</p>
        )}
        {pod.safetyNotice && (
          <div className="mt-5 rounded-xl bg-wemo-gold-100 p-4 text-wemo-gold-950">
            <h3 className="font-bold">안전 안내</h3>
            <p className="mt-1 leading-relaxed whitespace-pre-wrap">{pod.safetyNotice}</p>
          </div>
        )}
      </section>
    </article>
  );
}

function ApplicationToast({ minimum, onDismiss }: { minimum: number; onDismiss: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-lg px-4">
      <div className="flex w-full items-center gap-3 rounded-2xl bg-wemo-ink py-3 pr-2 pl-4 text-wemo-card shadow-lg">
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 shrink-0 fill-wemo-orange-300">
          <circle cx="12" cy="12" r="11" />
          <path d="m7 12 3.5 3.5L17 9" fill="none" className="stroke-wemo-ink" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <div role="status" aria-atomic="true" className="flex-1">
          <p className="font-bold">{applicationStatus.RECRUITING}</p>
          <p className="mt-0.5 text-sm text-wemo-orange-100">마감 때 최소 {minimum}명이 모이면 성사돼요.</p>
        </div>
        <button type="button" aria-label="신청 안내 닫기" onClick={onDismiss} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18">
            <path d="m4 4 10 10M4 14 14 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default function PodDetailView({
  pod, loading, error, notFound, backHref, backLabel, onRetry, applicationLink, balance, showApplied, onDismissApplied,
}: PodDetailViewProps) {
  const waiting = pod?.hasApplied && pod.status === "RECRUITING";
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 pt-3 pb-12 wrap-anywhere break-keep text-wemo-ink sm:pt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-2">
        <Link href={backHref} className="inline-flex min-h-11 items-center gap-1 font-semibold">
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none">
            <path d="m13 4-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {backLabel}
        </Link>
        {waiting && <WalletLink balance={balance ?? undefined} />}
      </div>
      {loading ? (
        <p role="status" className="py-16 text-center text-wemo-muted">봉사팟을 불러오고 있어요.</p>
      ) : notFound ? (
        <h1 className="py-16 text-center text-lg font-bold">봉사팟을 찾을 수 없어요.</h1>
      ) : error || !pod ? (
        <div role="alert" className="py-16 text-center">
          <p>{error || "봉사팟을 불러오지 못했어요."}</p>
          <button type="button" className="mt-2 min-h-11 font-bold text-wemo-primary" onClick={onRetry}>다시 시도</button>
        </div>
      ) : (
        <>
          {waiting && showApplied && <ApplicationToast minimum={pod.minParticipants} onDismiss={onDismissApplied} />}
          {pod.hasApplied && !waiting && (
            <section role="status" className="mb-4 rounded-2xl bg-wemo-card p-4">
              <h2 className="font-bold text-wemo-primary">
                {applicationStatus[pod.status]}
              </h2>
              {balance != null && <p className="mt-2 text-sm">사용 가능 잔액 {points(balance)}</p>}
              <nav className="flex gap-5 text-sm">
                {backHref !== "/applications" && <Link href="/applications" className={secondary}>내 신청 내역</Link>}
                <Link href="/wallet" className={secondary}>포인트 지갑</Link>
              </nav>
            </section>
          )}
          {pod.canManageAttendance && (
            <section role="status" className="mb-4 rounded-2xl bg-wemo-card p-4">
              <h2 className="font-bold text-wemo-primary">
                {pod.status === "RECRUITING" ? "등록 완료 · 모집 중" : "내가 만든 팟"}
              </h2>
              {pod.organizerType === "ORGANIZATION"
                ? <p className="mt-1 text-sm">기관 모집자는 보증금이 면제돼요.</p>
                : balance != null && <p className="mt-1 text-sm">사용 가능 잔액 {points(balance)}</p>}
              {backHref !== "/my-pods" && <Link href="/my-pods" className={secondary}>내가 만든 팟과 예치 내역 보기</Link>}
            </section>
          )}
          {(pod.hasApplied || pod.canManageAttendance) && canPreviewCompletion(pod) && (
            <div className="mb-5">
              <CompletionLink podId={pod.id} />
              <p className="mt-2 text-center text-sm text-wemo-muted">체험해도 출석과 포인트는 바뀌지 않아요.</p>
            </div>
          )}
          <PodContent pod={pod} />
          {waiting && backHref !== "/applications" && (
            <Link className={secondary + " mt-4 w-full"} href="/applications">내 신청 내역</Link>
          )}
          <p className="mt-6 text-center text-sm text-wemo-muted">위모 체험용 봉사팟이에요. 실제 결제는 없어요.</p>
          {!pod.hasApplied && !pod.canManageAttendance && pod.status === "RECRUITING" && (
            <div className="mt-3"><CompletionLink podId={pod.id} /></div>
          )}
          {applicationLink && (
            <div className="sticky bottom-0 bg-wemo-surface py-3">
              <ButtonLink className="w-full" href={applicationLink.href}>{applicationLink.label}</ButtonLink>
            </div>
          )}
        </>
      )}
    </main>
  );
}
