import Image from "next/image";
import Link from "next/link";
import { ButtonLink } from "@/components/Button";
import { ChristmasGift } from "@/components/ChristmasGift";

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
        <nav className="flex items-center gap-6 text-sm font-bold sm:text-base" aria-label="위모 소개">
          <a className="hidden py-3 sm:inline-block" href="#how">참여 방법</a>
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

const neighborStats = [
  { group: "혼자 사는 어르신", percent: 73.9, description: "생활에 어려움을 겪고 있어요." },
  { group: "미취학 자녀를 둔 한부모", percent: 66.7, description: "아이를 돌봐 줄 사람을 구하기 어려워요." },
];

const participationRate = 13.9;

function ParticipationChart() {
  return (
    <svg aria-hidden="true" viewBox="0 0 104 104" className="w-[30%] max-w-36 shrink-0">
      <g transform="rotate(-90 52 52)" fill="none" strokeWidth="12">
        <circle cx="52" cy="52" r="45" className="stroke-wemo-card/15" />
        <circle cx="52" cy="52" r="45" className="stroke-wemo-orange-300" pathLength="100" strokeDasharray={`${participationRate} 100`} />
      </g>
      <path className="fill-wemo-orange-300" d="M52 71 34 53C21 39 41 24 52 39 63 24 83 39 70 53Z" />
    </svg>
  );
}

function Neighbors() {
  return (
    <section className="mx-auto max-w-xl px-5 pt-12 pb-10 sm:px-8 sm:py-16 lg:max-w-6xl">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
        <div>
          <h2 className={heading}>크리스마스,<br />혼자인 사람이 많아요</h2>
          <dl className="mt-5 grid grid-cols-2 gap-3 sm:gap-4">
            {neighborStats.map(({ group, percent, description }) => (
              <div key={group} className="rounded-2xl bg-wemo-ink p-4 text-wemo-card sm:p-6">
                <dt className="min-h-10 text-sm leading-5 font-bold tracking-tight text-balance text-wemo-blue-300 sm:min-h-12 sm:text-lg sm:leading-6">{group}</dt>
                <dd>
                  <strong className="mt-3 block text-[clamp(2rem,10vw,3.5rem)] leading-none font-extrabold tracking-[-0.05em]">
                    {percent}<span className="ml-0.5 text-[0.65em]">%</span>
                  </strong>
                  <div aria-hidden="true" className="my-4 h-1.5 rounded-full bg-wemo-card/15">
                    <div className="h-full rounded-full bg-linear-to-r from-wemo-blue-600 to-wemo-blue-300" style={{ width: percent + "%" }} />
                  </div>
                  <p className="text-sm leading-relaxed tracking-tight text-pretty text-wemo-card/85 sm:text-base">{description}</p>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="flex flex-col">
          <h2 className={heading}>도우려는 마음은 있는데,<br />시작이 어려워요</h2>
          <div className="mt-5 flex grow items-center justify-between gap-3 rounded-2xl bg-wemo-ink p-5 text-wemo-card sm:p-7">
            <div>
              <p className="font-bold tracking-tight text-wemo-orange-300 sm:text-lg">실제 봉사 참여율</p>
              <strong className="mt-3 block text-[clamp(3rem,14vw,4.5rem)] leading-none font-extrabold tracking-[-0.05em]">
                {participationRate}<span className="ml-1 text-[0.65em]">%</span>
              </strong>
              <p className="mt-4 text-sm leading-relaxed tracking-tight text-wemo-card/85 sm:text-base">2025년 1365 자원봉사포털<br />등록자 약 1,580만 명 기준</p>
            </div>
            <ParticipationChart />
          </div>
        </div>
      </div>
      <p className="mt-4 leading-relaxed text-pretty text-wemo-muted lg:float-right">혼자서는 어디서 뭘 해야 할지 막막할 때가 있어요.</p>
      <details className="mt-2 text-sm text-wemo-muted">
        <summary className="w-fit cursor-pointer py-3 font-semibold">통계 출처 보기</summary>
        <ul className="space-y-2 border-l-2 border-wemo-border pl-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4">
          <li><a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156655081">보건복지부 · 2023년 노인실태조사</a> (73.9%)</li>
          <li><a href="https://www.mogef.go.kr/nw/enw/nw_enw_s001d.do?bbtSn=712551&mid=mda700">여성가족부 · 2024년 한부모가족 실태조사</a> (66.7%)</li>
          <li><a href="https://www.mois.go.kr/frt/bbs/type001/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000059&nttId=127515">행정안전부 · 2026년 대한민국 자원봉사 현황</a> (2025년 기준)</li>
        </ul>
      </details>
    </section>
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

const steps = [
  "우리 동네 봉사팟을 골라 신청해요.",
  "이웃들과 하루 봉사를 다녀와요.",
  "필요한 물품을 골라 선물하면, 전달 인증을 보내 드려요.",
];

export function WelcomeView({ firstVisit = true }: { firstVisit?: boolean }) {
  return (
    <main className="break-keep text-wemo-ink">
      <Invitation firstVisit={firstVisit} />
      <Neighbors />
      <Together />
      <section className="mx-auto grid max-w-xl gap-12 px-6 py-16 sm:px-8 sm:py-24 md:max-w-6xl md:grid-cols-2 md:gap-16">
        <div>
          <Image src="/wemo_logo.svg" width={82} height={82} alt="" className="-ml-2 mb-3" />
          <h2 className={heading}>그래서 WeMo가 모여요</h2>
          <p className="mt-4 leading-relaxed text-wemo-muted">우리가<strong className="text-wemo-coral-700">(We)</strong> 모여서<strong className="text-wemo-coral-700">(Mo)</strong>, 혼자서는 어려운 봉사를 함께 시작해요.</p>
          <p className="mt-3 leading-relaxed text-wemo-muted">한 사람 한 사람의 작은 불씨가 모이면, 서로를 <strong className="text-wemo-orange-700">위</strong>로하는 <strong className="text-wemo-orange-700">모</strong>닥불이 돼요.</p>
        </div>
        <div id="how" className="scroll-mt-8">
          <h2 className={heading}>이렇게 참여해요</h2>
          <ol className="mt-6 space-y-4">
            {steps.map((step, index) => (
              <li key={step} className="flex items-start gap-3 font-semibold">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-wemo-orange-100 text-sm font-bold text-wemo-orange-800">{index + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-6 space-y-2 border-t border-wemo-border pt-5 text-sm leading-relaxed text-wemo-muted">
            <p>참석하면 보증금을 돌려받을 수 있어요. 기관팟에서는 원하면 보증금을 그대로 선물로 바꿀 수도 있어요.</p>
            <p>수수료는 ‘배달비 (수수료)’로 결제 전에 보여 드려요.</p>
            <p>지금은 체험용 포인트를 사용해요. 구매와 배송, 전달 인증은 모두 모의로 진행해요.</p>
          </div>
        </div>
      </section>
      <footer className="bg-linear-to-b from-wemo-surface to-wemo-gold-50 px-5 pb-14 text-center">
        <StartLink firstVisit={firstVisit} />
        {firstVisit && <p className="mt-3 text-sm text-wemo-muted">체험용으로 카카오 인증 없이 시작해요.</p>}
      </footer>
    </main>
  );
}
