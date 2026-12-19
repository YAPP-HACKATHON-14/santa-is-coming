const heading = "text-[1.65rem] leading-[1.32] font-extrabold tracking-[-0.045em] text-balance sm:text-4xl";

const neighborStats = [
  { group: "혼자 사는 어르신", percent: 73.9, description: "10명 중 약 7명이 생활에 어려움을 겪어요." },
  { group: "미취학 자녀를 둔 한부모", percent: 64.1, description: "10명 중 약 6명이 아이를 돌봐 줄 사람을 구하기 어려워요." },
];

function StatCard({ label, percent, description, icon }: {
  label: string;
  percent: number;
  description: string;
  icon: "chat" | "heart" | "person";
}) {
  const blue = icon === "chat";
  return (
    <div className="flex grow items-center justify-between gap-3 rounded-2xl bg-wemo-ink p-5 text-wemo-card sm:p-6">
      <div>
        <h3 className={`font-bold tracking-tight sm:text-lg ${blue ? "text-wemo-blue-300" : "text-wemo-orange-300"}`}>{label}</h3>
        <strong className="my-2 block text-[clamp(2.5rem,12vw,3.5rem)] leading-none font-extrabold tracking-[-0.05em]">
          {percent}<span className="ml-1 text-[0.65em]">%</span>
        </strong>
        <p className="text-sm leading-relaxed tracking-tight text-pretty text-wemo-card/85 sm:text-base">{description}</p>
      </div>
      <svg aria-hidden="true" viewBox="0 0 104 104" className={`w-[27%] max-w-28 shrink-0 ${blue ? "text-wemo-blue-300" : "text-wemo-orange-300"}`}>
        <g transform="rotate(-90 52 52)" fill="none" strokeWidth="12">
          <circle cx="52" cy="52" r="45" className="stroke-wemo-card/15" />
          <circle cx="52" cy="52" r="45" stroke="currentColor" pathLength="100" strokeDasharray={`${percent} 100`} />
        </g>
        {icon === "heart" && <path fill="currentColor" d="M52 71 34 53C21 39 41 24 52 39 63 24 83 39 70 53Z" />}
        {icon === "chat" && (
          <g fill="currentColor">
            <path d="M31 49a21 17 0 1 1 21 17h-6l-12 6 3-11a21 17 0 0 1-6-12Z" />
            {[42, 52, 62].map(x => <circle key={x} cx={x} cy="49" r="3" className="fill-wemo-ink" />)}
          </g>
        )}
        {icon === "person" && (
          <g fill="currentColor">
            <circle cx="52" cy="40" r="10" />
            <path d="M33 70c0-23 38-23 38 0Z" />
          </g>
        )}
      </svg>
    </div>
  );
}

export function VolunteerStats() {
  return (
    <section className="mx-auto max-w-xl px-5 pt-12 pb-10 sm:px-8 sm:py-16 lg:max-w-6xl">
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="mb-2">
            <h2 className={heading}>크리스마스는<br />선물을 주는 날이에요</h2>
            <p className="mt-3 leading-relaxed text-pretty text-wemo-muted">혼자 보내는 이웃에게는 가장 쓸쓸한 날이기도 해요.</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:gap-4">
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
          <StatCard label="힘들 때 이야기할 상대가 없는 사람" icon="chat" percent={21.3}
            description="19세 이상 10명 중 약 2명은 우울할 때 이야기를 나눌 사람이 없어요." />
        </div>
        <div className="flex flex-col gap-3 sm:gap-4">
          <div className="mb-2">
            <h2 className={heading}>도우려는 마음은 있는데,<br />시작이 어려워요</h2>
            <p className="mt-3 leading-relaxed text-pretty text-wemo-muted">혼자서는 어디서 무엇을 해야 할지 막막하니까요.</p>
          </div>
          <StatCard label="앞으로 1년 안에 기부할 의향" icon="heart" percent={39.6}
            description="13세 이상 10명 중 약 4명이 기부할 마음이 있다고 답했어요." />
          <StatCard label="실제 봉사 참여율" icon="person" percent={13.9}
            description="2025년 1365 자원봉사포털 등록자 약 1,580만 명 중 실제로 활동한 비율이에요." />
        </div>
      </div>
      <details className="mt-3 text-sm text-wemo-muted">
        <summary className="w-fit cursor-pointer py-3 font-semibold">통계 출처 보기</summary>
        <ul className="space-y-2 border-l-2 border-wemo-border pl-4 leading-relaxed [&_a]:underline [&_a]:underline-offset-4">
          <li><a href="https://www.korea.kr/briefing/pressReleaseView.do?newsId=156655081">보건복지부 · 2023년 노인실태조사</a> (73.9%)</li>
          <li><a href="https://www.mogef.go.kr/nw/enw/nw_enw_s001d.do?bbtSn=710160&mid=mda700">여성가족부 · 2021년 한부모가족 실태조사</a> (64.1%)</li>
          <li><a href="https://mods.go.kr/boardDownload.es?bid=12316&list_no=443854&seq=4#page=29">국가데이터처 · 국민 삶의 질 2025, 사회적 고립도</a> (2025년 사회조사, 19세 이상 21.3%)</li>
          <li><a href="https://mods.go.kr/boardDownload.es?bid=219&list_no=439196&seq=3#page=34">국가데이터처 · 2025년 사회조사, 기부 의사</a> (13세 이상 39.6%)</li>
          <li><a href="https://www.mois.go.kr/frt/bbs/type001/commonSelectBoardArticle.do?bbsId=BBSMSTR_000000000059&nttId=127515">행정안전부 · 2026년 대한민국 자원봉사 현황</a> (2025년 활동률 13.9%)</li>
        </ul>
      </details>
    </section>
  );
}
