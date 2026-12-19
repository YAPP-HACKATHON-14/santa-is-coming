import Image from "next/image";
import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { WalletLink } from "@/components/WalletLink";
import { FilterPill } from "@/components/FilterPill";
import { PodCardLink } from "@/components/PodCardLink";
import type { Organizer, PodCard } from "@/lib/api/pods";

type PodListViewProps = {
  balance: number | null;
  region: string;
  regionInput: string;
  organizerType: Organizer | null;
  pods: PodCard[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  error: string | null;
  onRegionChange: (value: string) => void;
  onSearch: () => void;
  onAllRegions: () => void;
  onFilter: (value: Organizer | null) => void;
  onRetry: () => void;
  onMore: () => void;
  detailHref: (id: string) => string;
};

const filters = [
  [null, "전체"],
  ["ORGANIZATION", "기관팟"],
  ["INDIVIDUAL", "개인팟"],
] as const;

const statusLabels = {
  RECRUITING: "모집 중",
  CONFIRMED: "모집 성사",
  CANCELLED: "모집 취소",
  AWAITING_ATTENDANCE: "출석 확인 중",
  ATTENDANCE_CONFIRMED: "활동 완료",
};

const seoulTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "short",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function PodTime({ value }: { value: string }) {
  return <time dateTime={value}>{seoulTime.format(new Date(value))}</time>;
}

export function PodLabels({ pod, closed = false, status }: { pod: PodCard; closed?: boolean; status?: string }) {
  const organization = pod.organizerType === "ORGANIZATION";
  const full = pod.status === "RECRUITING" && pod.remainingSeats === 0;
  const label = closed && pod.status === "RECRUITING" ? "모집 마감" : statusLabels[pod.status];
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
      <span className={`rounded-lg px-2.5 py-1 text-xs font-bold ${organization
        ? "bg-wemo-blue-100 text-wemo-blue-800"
        : "bg-wemo-orange-100 text-wemo-orange-800"}`}>
        {organization ? "기관팟" : "개인팟"}
      </span>
      <span className="text-wemo-muted">{pod.neighborhood}</span>
      <span className="ml-auto text-wemo-primary">
        {status ?? (pod.hasApplied && pod.status === "RECRUITING" ? "신청 완료" : full && !closed ? "정원 마감" : label)}
      </span>
    </div>
  );
}

export function PodSummary({ pod, status }: { pod: PodCard; status?: string }) {
  return (
    <>
      <PodLabels pod={pod} status={status} />
      <h2 className="mt-3 flex items-center justify-between gap-2 text-xl leading-snug font-bold tracking-tight">
        {pod.title}
        <svg aria-hidden="true" className="size-5 shrink-0 text-wemo-muted" viewBox="0 0 20 20" fill="none">
          <path d="m7 4 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </h2>
      <p className="mt-2 flex items-center gap-2 text-sm text-wemo-muted">
        <svg aria-hidden="true" className="size-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <rect x="2.5" y="4" width="15" height="13.5" rx="2.5" />
          <path d="M6 2v4m8-4v4M3 9h14" />
        </svg>
        <PodTime value={pod.startsAt} />
      </p>
    </>
  );
}

function PodItem({ pod, href }: { pod: PodCard; href: string }) {
  return (
    <li>
      <PodCardLink href={href}>
        <PodSummary pod={pod} />
        <div className="mt-4 flex flex-wrap gap-x-2 gap-y-1 border-t border-wemo-border pt-3 text-sm">
          <strong>신청 {pod.applicantCount}명</strong>
          <span className="text-wemo-muted">· 최소 {pod.minParticipants}명</span>
          {pod.status === "RECRUITING" && pod.remainingSeats !== null && (
            <span className="ml-auto font-semibold text-wemo-primary">{pod.remainingSeats}자리 남음</span>
          )}
        </div>
      </PodCardLink>
    </li>
  );
}

export default function PodListView({
  balance, region, regionInput, organizerType, pods, loading, loadingMore, hasMore, error,
  onRegionChange, onSearch, onAllRegions, onFilter, onRetry, onMore, detailHref,
}: PodListViewProps) {
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 pt-5 pb-12 wrap-anywhere break-keep text-wemo-ink sm:pt-10">
      <header className="flex flex-wrap items-center justify-between gap-x-2">
        <span className="flex shrink-0 items-center gap-1 text-xl font-black">
          <Image src="/wemo_logo.svg" alt="" width={36} height={36} />
          WEMO
        </span>
        {balance !== null && (
          <nav aria-label="내 계정" className="-mr-2 flex items-center gap-1">
            <WalletLink balance={balance} />
            <Link href="/settings" aria-label="설정"
              className="grid size-11 place-items-center rounded-full hover:bg-wemo-orange-50 focus-visible:outline-2 focus-visible:outline-wemo-orange-700">
              <svg aria-hidden="true" className="size-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="m10 2-.6 2.4-2 .9L5.2 4 2.8 8.1l1.9 1.7v4.4l-1.9 1.7L5.2 20l2.2-1.3 2 .9L10 22h4l.6-2.4 2-.9 2.2 1.3 2.4-4.1-1.9-1.7V9.8l1.9-1.7L18.8 4l-2.2 1.3-2-.9L14 2Z" />
                <circle cx="12" cy="12" r="3.3" />
              </svg>
            </Link>
          </nav>
        )}
      </header>
      <nav aria-label="봉사팟 바로가기" className="mt-6 grid grid-cols-2 gap-4">
        <ButtonLink href="/applications" variant="exploreTile">
          <span>내 팟<br />확인하기</span>
        </ButtonLink>
        <ButtonLink href="/pods/new" variant="createTile">
          <span>봉사팟<br />만들기</span>
        </ButtonLink>
      </nav>
      <h1 id="pod-list" className="mt-10 scroll-mt-5 text-[1.7rem] leading-tight font-extrabold tracking-tight">
        {region || "전체 동네"} 봉사팟
      </h1>
      <form
        role="search"
        className="mt-5 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSearch();
        }}
      >
        <input
          type="search"
          aria-label="동네 검색"
          value={regionInput}
          onChange={(event) => onRegionChange(event.target.value)}
          placeholder="동네 이름을 입력해 주세요"
          maxLength={40}
          className="min-w-0 flex-1 rounded-xl border border-wemo-border bg-wemo-card px-4 py-3 placeholder:text-wemo-muted focus:outline-wemo-primary"
        />
        <Button type="submit" className="shrink-0 px-5">
          검색
        </Button>
      </form>
      <div className="mt-4 mb-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <div role="group" aria-label="모집 주체" className="flex flex-wrap gap-2">
          {filters.map(([value, label]) => (
            <FilterPill
              key={label}
              selected={value === organizerType}
              onClick={() => onFilter(value)}
            >
              {label}
            </FilterPill>
          ))}
        </div>
        {region && (
          <button type="button" className="min-h-11 font-semibold text-wemo-primary" onClick={onAllRegions}>
            전체 동네
          </button>
        )}
      </div>
      <section aria-label="봉사팟 목록" aria-busy={loading || loadingMore}>
        {loading ? (
          <p role="status" className="py-16 text-center text-wemo-muted">봉사팟을 찾고 있어요.</p>
        ) : pods.length > 0 ? (
          <ul className="space-y-3">
            {pods.map((pod) => <PodItem key={pod.id} pod={pod} href={detailHref(pod.id)} />)}
          </ul>
        ) : !error && (
          <div role="status" className="rounded-2xl bg-wemo-gradient-soft px-4 py-10 text-center">
            <p className="font-bold">조건에 맞는 봉사팟이 없어요.</p>
            <p className="mt-2 text-sm text-wemo-muted">다른 동네나 모집 주체를 선택해 보세요.</p>
          </div>
        )}
        {error && !loading && (
          <div role="alert" className="mt-6 text-center">
            <p>{error}</p>
            <button type="button" onClick={onRetry} className="mt-2 min-h-11 font-bold text-wemo-primary">다시 시도</button>
          </div>
        )}
        {hasMore && !loading && !error && (
          <button
            type="button"
            onClick={onMore}
            disabled={loadingMore}
            className="mt-5 w-full rounded-xl border border-wemo-border bg-wemo-card py-3 font-bold disabled:text-wemo-muted"
          >
            {loadingMore ? "불러오는 중…" : "봉사팟 더 보기"}
          </button>
        )}
      </section>
    </main>
  );
}
