import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { RequestState } from "@/app/ParticipationView";
import { ButtonLink } from "@/components/Button";
import { WalletLink } from "@/components/WalletLink";
import type { RequestError } from "@/lib/api/participation";

const tabs = [
  { name: "applications", label: "내 신청 내역" },
  { name: "my-pods", label: "내가 만든 팟" },
] as const;

type HistoryTab = typeof tabs[number]["name"];

export function PodHistoryView({ tab, loading, error, onRetry, children }: {
  tab: HistoryTab;
  loading: boolean;
  error: RequestError | null;
  onRetry: () => void;
  children: ReactNode;
}) {
  const guest = error && ["UNAUTHENTICATED", "PROFILE_INCOMPLETE"].includes(error.code);
  return (
    <main className="mx-auto min-h-dvh max-w-lg px-5 pt-3 pb-12 wrap-anywhere break-keep text-wemo-ink sm:pt-8">
      <header className="grid grid-cols-[1fr_auto_1fr] items-center">
        <Link href="/pods" aria-label="봉사팟 목록"
          className="-ml-3 grid size-11 place-items-center rounded-full hover:bg-wemo-orange-50 focus-visible:outline-wemo-orange-700">
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </Link>
        <h1 className="text-xl font-extrabold tracking-tight">내 팟</h1>
        <div className="-mr-2 justify-self-end">{!guest && <WalletLink />}</div>
      </header>
      <nav aria-label="내 팟" className="mt-3 grid grid-cols-2 border-b border-wemo-border">
        {tabs.map(({ name, label }) => (
          <Link key={name} href={"/" + name} replace aria-current={tab === name ? "page" : undefined}
            className="relative py-3.5 text-center font-semibold text-wemo-muted hover:text-wemo-ink focus-visible:outline-wemo-orange-700 aria-[current=page]:font-extrabold aria-[current=page]:text-wemo-ink">
            {label}
            {tab === name && <span aria-hidden="true" className="absolute inset-x-0 -bottom-px h-[3px] rounded-full bg-wemo-gradient-brand" />}
          </Link>
        ))}
      </nav>
      <section aria-label={tab === "applications" ? "내 신청 내역" : "내가 만든 팟"}
        aria-busy={loading} className="mt-5 space-y-4">
        {guest ? (
          <HistoryEmpty tab={tab} guest />
        ) : (
          <>
            {children}
            {error && <RequestState error={error} onRetry={onRetry} />}
            {loading && (
              <div role="status" className="motion-safe:animate-pulse rounded-2xl border border-wemo-border p-5">
                <span className="sr-only">내 팟을 불러오고 있어요.</span>
                <div className="h-6 w-16 rounded-lg bg-wemo-orange-100" />
                <div className="mt-4 h-5 w-5/6 rounded-full bg-wemo-orange-50" />
                <div className="mt-3 h-4 w-2/3 rounded-full bg-wemo-orange-50" />
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export function HistoryEmpty({ tab, guest = false }: { tab: HistoryTab; guest?: boolean }) {
  const applied = tab === "applications";
  return (
    <div className="flex flex-col items-center px-2 pt-12 text-center">
      <Image src="/wemo_logo.svg" alt="" width={96} height={96} />
      <h2 className="mt-5 text-xl font-extrabold tracking-tight">
        {guest ? "내 팟을 확인해 보세요" : applied ? "아직 신청한 봉사팟이 없어요." : "아직 만든 봉사팟이 없어요."}
      </h2>
      <p className="mt-2 text-sm leading-relaxed text-wemo-muted">
        {guest ? "동네를 설정하면 신청한 팟과 만든 팟을 모아 볼 수 있어요."
          : applied ? "가까운 이웃과 함께할 봉사팟을 찾아보세요." : "관심사나 재능을 적으면 AI가 모집글 초안을 써 줘요."}
      </p>
      <ButtonLink className="mt-7 w-full max-w-xs"
        href={guest ? "/onboarding?intent=" + tab : applied ? "/pods?region=" : "/pods/new"}>
        {guest ? "위모 시작하기" : applied ? "전체 봉사팟 둘러보기" : "새 봉사팟 만들기"}
      </ButtonLink>
    </div>
  );
}
