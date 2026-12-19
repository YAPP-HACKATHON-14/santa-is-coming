import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { ChristmasGift } from "@/components/ChristmasGift";
import { VolunteerStats } from "./VolunteerStats";
import { VolunteerJourney } from "./VolunteerJourney";

const heading = "text-[1.65rem] leading-[1.32] font-extrabold tracking-[-0.045em] text-balance sm:text-4xl";

type WelcomeProps = { firstVisit: boolean };

function StartLink({ firstVisit }: WelcomeProps) {
  return (
    <ButtonLink href={firstVisit ? "/onboarding" : "/pods"} className="w-full max-w-sm gap-3 text-[1.0625rem] md:max-w-xs">
      {firstVisit ? "카카오로 시작하기" : "봉사팟 목록으로 돌아가기"}
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path d="M3 10h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </ButtonLink>
  );
}

function Invitation({ firstVisit }: WelcomeProps) {
  return (
    <div className="bg-linear-to-b from-wemo-blue-50 via-wemo-surface to-wemo-surface">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 sm:px-8 sm:py-5">
        <span className="text-xl font-black tracking-[0.12em]">WEMO</span>
        <nav className="flex items-center gap-3 text-sm font-bold sm:gap-6 sm:text-base" aria-label="위모 소개">
          <a className="py-3 hover:underline" href="#how">참여 방법</a>
          <Link className="inline-flex min-h-11 items-center gap-1.5 text-wemo-coral-800 hover:underline" href="/santa">
            <ChristmasGift className="size-6" />선물 체험하기
          </Link>
        </nav>
      </header>
      <section className="mx-auto grid max-w-xl justify-items-center gap-y-6 px-5 pt-6 text-center sm:px-8 md:max-w-6xl md:grid-cols-[45fr_55fr] md:items-center md:justify-items-start md:gap-x-6 md:gap-y-8 md:py-14 md:text-left">
        <div className={firstVisit ? "md:row-span-2 md:self-center" : "md:self-end"}>
          <h1 className="text-[clamp(2rem,9.5vw,3rem)] leading-[1.2] font-black tracking-[-0.055em] md:text-[clamp(2.25rem,4.6vw,3.625rem)]">
            혼자인 사람들에게<br />
            <span className="text-wemo-coral-600">산타</span>가 되어 주세요
          </h1>
          <p className="mt-4 text-[clamp(0.875rem,4vw,1.125rem)] leading-relaxed font-medium tracking-tight text-pretty text-wemo-muted sm:mt-6 md:text-[clamp(0.95rem,1.5vw,1.125rem)]">
            동네 이웃과 봉사팟으로 함께 다녀오고,<br />
            기관에 꼭 필요한 물품을 크리스마스 선물로 전해요.
          </p>
        </div>
        <Image
          src="/santa-village.webp" alt="눈 내린 동네에서 산타 모자를 쓴 위모 불씨가 선물 상자를 건네는 모습"
          width={1280} height={853} loading="eager" fetchPriority="high" unoptimized
          className="h-auto w-full rounded-[2rem_0.875rem_2rem_2rem] shadow-xl shadow-wemo-orange-100/70 md:col-start-2 md:row-span-2 md:row-start-1 md:rounded-[3.5rem_1.25rem_3.5rem_3.5rem]"
        />
        {!firstVisit && (
          <div className="w-full md:self-start">
            <StartLink firstVisit={false} />
          </div>
        )}
      </section>
    </div>
  );
}

function NeighborsIcon() {
  return (
    <svg aria-hidden="true" className="size-12" viewBox="0 0 48 48">
      <g className="fill-wemo-blue-400">
        <circle cx="13" cy="17" r="7" />
        <rect x="2" y="26" width="22" height="12" rx="6" />
      </g>
      <g className="fill-wemo-gold-400">
        <circle cx="35" cy="17" r="7" />
        <rect x="24" y="26" width="22" height="12" rx="6" />
      </g>
      <g className="fill-wemo-coral-500 stroke-wemo-orange-50" strokeWidth="2">
        <circle cx="24" cy="12" r="9" />
        <path d="M11 34a13 13 0 0 1 26 0v2a5 5 0 0 1-5 5H16a5 5 0 0 1-5-5z" />
      </g>
    </svg>
  );
}

function LetterIcon() {
  return (
    <svg aria-hidden="true" className="size-12" viewBox="0 0 48 48">
      <path d="M3 19 20 5q4-3 8 0l17 14v18H3Z" className="fill-wemo-blue-500" />
      <rect x="9" y="9" width="30" height="27" rx="3" className="fill-wemo-card" />
      <path d="M24 26c-16-10-4-16 0-10 5-6 16 0 0 10Z" className="fill-wemo-coral-500" />
      <path d="m3 19 21 12 21-12v18q0 5-5 5H8q-5 0-5-5Z" className="fill-wemo-blue-300" />
      <path d="m4 40 17-12q3-2 6 0l17 12q-1 2-4 2H8q-3 0-4-2Z" className="fill-wemo-blue-200" />
    </svg>
  );
}

const connections = [
  { name: "봉사팟", text: "가까운 이웃과 하루만 함께 다녀와요.", art: <NeighborsIcon /> },
  { name: "소원 편지 · 기관 위시리스트", text: "기관이 직접 고른, 지금 꼭 필요한 물품만 보여 드려요.", art: <LetterIcon /> },
  { name: "산타의 선물", text: "방문 직후 포인트로 선물을 고르면, 구매와 전달은 우리가 대신해요.", art: <ChristmasGift className="size-12" /> },
];

function Together() {
  return (
    <section className="bg-wemo-orange-50">
      <div className="mx-auto max-w-xl px-6 py-14 sm:px-8 sm:py-20 md:max-w-6xl">
        <h2 className={heading + " md:text-center"}>WeMo가 연결해 드려요</h2>
        <ul className="mt-9 grid gap-8 md:grid-cols-3 md:gap-10">
          {connections.map(({ name, text, art }) => (
            <li key={name} className="flex gap-4 md:flex-col md:items-center md:text-center">
              <div className="shrink-0">{art}</div>
              <div>
                <h3 className="text-lg font-extrabold tracking-tight">{name}</h3>
                <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">{text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function WelcomeView({ firstVisit = true }: { firstVisit?: boolean }) {
  return (
    <main className="break-keep text-wemo-ink">
      <Invitation firstVisit={firstVisit} />
      <VolunteerStats />
      <Together />
      <section className="mx-auto max-w-xl px-5 pt-12 sm:px-8 lg:text-center">
        <div>
          <Image src="/wemo_logo.svg" width={82} height={82} alt="" className="-ml-2 mb-3" />
          <h2 className={heading}>그래서 WeMo가 모여요</h2>
          <p className="mt-4 leading-relaxed text-wemo-muted">우리가<strong className="text-wemo-coral-700">(We)</strong> 모여서<strong className="text-wemo-coral-700">(Mo)</strong>, 혼자서는 어려운 봉사를 함께 시작해요.</p>
          <p className="mt-3 leading-relaxed text-wemo-muted">한 사람 한 사람의 작은 불씨가 모이면, 서로를 <strong className="text-wemo-orange-700">위</strong>로하는 <strong className="text-wemo-orange-700">모</strong>닥불이 돼요.</p>
        </div>
      </section>
      <VolunteerJourney />
      <footer className="bg-linear-to-b from-wemo-surface to-wemo-gold-50 px-5 pb-14 text-center">
        <StartLink firstVisit={firstVisit} />
        {firstVisit && <p className="mt-3 text-sm text-wemo-muted">체험용으로 카카오 인증 없이 시작해요.</p>}
      </footer>
    </main>
  );
}
