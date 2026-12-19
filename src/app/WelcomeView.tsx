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
        <span className="text-lg font-black tracking-[0.075em] sm:text-xl">WEMO <span className="text-sm font-bold tracking-tight text-wemo-muted">(위모)</span></span>
        <nav className="flex items-center gap-2 text-[0.8125rem] font-bold min-[360px]:gap-4 min-[360px]:text-sm sm:gap-6 sm:text-base" aria-label="위모 소개">
          <a className="py-3 hover:underline" href="#how">참여 방법</a>
          <Link className="inline-flex min-h-11 items-center gap-1.5 text-wemo-coral-800 hover:underline" href="/santa">
            <ChristmasGift className="size-6" />선물 체험하기
          </Link>
        </nav>
      </header>
      <section className="mx-auto grid max-w-xl justify-items-center gap-y-6 px-5 pt-6 text-center sm:px-8 md:max-w-6xl md:grid-cols-[45fr_55fr] md:items-center md:justify-items-start md:gap-x-6 md:gap-y-8 md:py-14 md:text-left">
        <div className={firstVisit ? "md:row-span-2 md:self-center" : "md:self-end"}>
          <p className="mb-4 text-sm leading-relaxed font-semibold tracking-tight text-balance text-wemo-orange-800 sm:text-base">우리가 모이면, 서로에게 위로가 되는 모닥불이 돼요.</p>
          <h1 className="text-[clamp(2rem,9.5vw,3rem)] leading-[1.2] font-black tracking-[-0.055em] md:text-[clamp(2.25rem,4.6vw,3.625rem)]">
            혼자인 사람들에게<br />
            <span className="text-wemo-coral-600">산타</span>가 되어 주세요
          </h1>
          <p className="mt-4 text-[clamp(0.875rem,4vw,1.125rem)] leading-relaxed font-medium tracking-tight text-pretty text-wemo-muted sm:mt-6 md:text-[clamp(0.95rem,1.5vw,1.125rem)]">
            동네 이웃과 봉사팟으로 함께 다녀오고,<br />
            산타처럼 선물도 같이 전해 주세요.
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

function WhyTogether() {
  return (
    <section className="bg-wemo-blue-50">
      <div className="mx-auto max-w-xl px-5 py-12 sm:px-8 sm:py-16 lg:grid lg:max-w-6xl lg:grid-cols-[2fr_3fr] lg:gap-x-14">
        <h2 className={heading}>함께하면 더 잘해요</h2>
        <ul className="mt-6 divide-y divide-wemo-blue-200 lg:row-span-2 lg:mt-0">
          <li className="pb-5">
            <h3 className="text-lg font-extrabold tracking-tight">함께라면 가요</h3>
            <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">
              미국의 13~22세 대상 설문에서 정기적으로 봉사하는 친구가 있는 응답자의 <strong className="text-wemo-blue-700">75.9%</strong>가 자신도 봉사한다고 답했어요.
            </p>
          </li>
          <li className="py-5">
            <h3 className="text-lg font-extrabold tracking-tight">필요한 걸 알면 줄 수 있어요</h3>
            <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">받는 사람이 직접 고른 위시리스트가 있으면, 무엇을 선물할지 고민하는 시간과 부담을 덜 수 있어요.</p>
          </li>
          <li className="pt-5">
            <h3 className="text-lg font-extrabold tracking-tight">함께한 하루를 선물로 이어요</h3>
            <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">오늘 만난 이웃이 떠오를 때, 그 마음을 전해 보세요. 기관팟에서 참석이 확인되면 바로 선물을 고를 수 있어요.</p>
          </li>
        </ul>
        <details className="mt-4 text-sm text-wemo-muted lg:self-start">
          <summary className="w-fit cursor-pointer py-3 font-semibold">설문과 기사 보기</summary>
          <ul className="space-y-2 leading-relaxed [&_a]:underline [&_a]:underline-offset-4">
            <li><a href="https://cdnsm5-ss19.sharpschool.com/UserFiles/Servers/Server_1301619/File/Counseling/Volunteering/2012-Web-Singleview_0.pdf#page=9">DoSomething.org · 미국 13~22세 4,363명 설문 (2012)</a></li>
            <li><a href="https://www.etnews.com/20260604000106">전자신문 · 카카오톡 선물하기 위시리스트 활용 사례 (2026년 6월)</a></li>
          </ul>
        </details>
      </div>
    </section>
  );
}

const connections = [
  { name: "봉사팟", text: "가까운 이웃과 하루만 함께 다녀와요.", art: <NeighborsIcon /> },
  { name: "소원 편지 · 기관 위시리스트", text: "기관이 직접 고른, 지금 꼭 필요한 물품만 보여 드려요.", art: <LetterIcon /> },
  { name: "산타의 선물", text: "다녀온 뒤 포인트로 선물을 고르면, 구매와 전달은 위모가 대신해요.", art: <ChristmasGift className="size-12" /> },
];

function Together() {
  return (
    <section className="mx-auto max-w-xl px-5 py-12 sm:px-8 sm:py-16 lg:max-w-6xl lg:text-center">
      <Image src="/wemo_logo.svg" width={72} height={72} alt="" className="-ml-2 mb-3 lg:mx-auto" />
      <h2 className={heading}>그래서 WeMo가 모여요</h2>
      <p className="mt-4 leading-relaxed text-pretty text-wemo-muted">
        <strong className="text-wemo-coral-700">우리(We)</strong>가 <strong className="text-wemo-coral-700">모(Mo)</strong>여서, 혼자서는 어려운 봉사를 함께 시작해요.
      </p>
      <p className="mt-2 leading-relaxed text-pretty text-wemo-muted">한 사람 한 사람의 작은 불씨가 모이면, 서로를 <strong className="text-wemo-orange-700">위</strong>로하는 <strong className="text-wemo-orange-700">모</strong>닥불이 돼요.</p>
      <ul className="mt-9 grid gap-7 lg:grid-cols-3 lg:gap-10">
        {connections.map(({ name, text, art }) => (
          <li key={name} className="flex gap-4 lg:flex-col lg:items-center">
            <div className="shrink-0">{art}</div>
            <div>
              <h3 className="text-lg font-extrabold tracking-tight">{name}</h3>
              <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">{text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

const differences = [
  { title: "기관과 연결돼요", text: "인증받은 기관이 일정과 활동을 올려요. 어디로 가서 어떤 일을 할지 미리 알 수 있어요." },
  { title: "기관이 필요한 걸 직접 골라요", text: "기관이 위시리스트에 올린 물품 중에서 고르니까, 지금 꼭 필요한 선물이 전해져요." },
  { title: "봉사하고 물품 기부까지 한 번에 해요", text: "참석 확인 후 보증금과 포인트로 선물을 골라요. 구매부터 배송, 전달 인증까지 위모가 맡아요." },
];

function GiftStory() {
  return (
    <section className="bg-wemo-orange-50">
      <div className="mx-auto grid max-w-xl gap-10 px-5 py-12 sm:px-8 sm:py-16 lg:max-w-6xl lg:grid-cols-2 lg:items-center lg:gap-14">
        <div className="rounded-[2rem_0.875rem_2rem_2rem] bg-wemo-gradient-soft p-6 sm:p-9">
          <ChristmasGift className="mb-6 size-16" />
          <h2 className={heading}>산타처럼<br />선물을 전해 주세요</h2>
          <p className="mt-5 text-lg font-bold text-wemo-orange-900">빈손으로 가도 괜찮아요.</p>
          <p className="mt-2 leading-relaxed text-pretty text-wemo-orange-900">봉사를 다녀온 뒤, 기관이 기다리던 물품을 크리스마스 선물로 골라 주세요.</p>
          <p className="mt-3 leading-relaxed text-pretty text-wemo-orange-900">이웃과 함께 나눈 정성을 담아 위모가 대신 사서 전해 드려요. 선물이 도착하면 전달 인증도 확인할 수 있어요.</p>
        </div>
        <div>
          <h2 className={heading}>소모임과는 이렇게 달라요</h2>
          <p className="mt-3 leading-relaxed text-pretty text-wemo-muted">소모임에서 만날 사람을 찾듯, 위모에서는 함께 봉사할 이웃을 만나요. 기관 방문부터 물품 기부까지 한곳에서 이어져요.</p>
          <ul className="mt-6 space-y-5">
            {differences.map(item => (
              <li key={item.title} className="flex items-start gap-3">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="mt-1 size-5 shrink-0 fill-wemo-coral-700">
                  <circle cx="12" cy="12" r="12" />
                  <path d="m6.5 12 3.5 3.5 7.5-7.5" className="stroke-wemo-card" strokeWidth="2.4" strokeLinecap="round" fill="none" />
                </svg>
                <div>
                  <h3 className="text-lg font-bold tracking-tight">{item.title}</h3>
                  <p className="mt-1 leading-relaxed text-pretty text-wemo-muted">{item.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function WelcomeView({ firstVisit = true }: { firstVisit?: boolean }) {
  return (
    <main className="break-keep text-wemo-ink">
      <Invitation firstVisit={firstVisit} />
      <VolunteerStats />
      <WhyTogether />
      <Together />
      <GiftStory />
      <VolunteerJourney />
      <footer className="bg-linear-to-b from-wemo-surface to-wemo-gold-50 px-5 pb-14 text-center">
        <StartLink firstVisit={firstVisit} />
        {firstVisit && <p className="mt-3 text-sm text-wemo-muted">체험용으로 카카오 인증 없이 시작해요.</p>}
      </footer>
    </main>
  );
}
