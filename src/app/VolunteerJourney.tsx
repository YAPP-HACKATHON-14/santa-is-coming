const steps = [
  {
    title: "동네 봉사팟 둘러보기",
    description: "가입할 때 활동할 동네를 고르면 근처에서 모집 중인 봉사팟을 볼 수 있어요.",
  },
  {
    title: "마음에 드는 봉사팟 신청하기",
    description: "날짜와 장소, 할 일과 모집 인원을 보고 신청해요. 본인인증은 처음 한 번만 하면 돼요.",
  },
  {
    title: "보증금으로 참여 약속하기",
    description: <>포인트를 충전하고 기본 보증금 <strong className="font-bold text-wemo-orange-800">20,000P</strong>를 맡겨요. 참석하면 전액 돌려받을 수 있어요.</>,
  },
  {
    title: "봉사팟 확정 여부 확인하기",
    description: "모집 마감 때 최소 인원이 모이면 팟이 확정돼요. 모자라면 팟이 취소되고 보증금은 자동으로 돌아와요. 결과는 ‘내 신청 내역’에서 확인해요.",
  },
  {
    title: "이웃들과 하루 다녀오기",
    description: "약속한 장소에서 이웃들과 만나 함께 봉사해요.",
  },
  {
    title: "참석 확인받기",
    description: "방장이나 기관 담당자가 출석을 확인해 줘요. 팟 방에서 내 출석을 확인할 수 있어요.",
  },
  {
    title: "후기 남기고 선물 고르기",
    description: "함께한 하루를 후기로 남기고, 기관팟의 위시리스트에서 크리스마스 선물을 골라요. 둘 다 건너뛰어도 괜찮아요.",
  },
  {
    title: "보증금 돌려받거나 선물로 바꾸기",
    description: "보증금 전액을 돌려받거나 기관팟에서 고른 물품에 쓸 수 있어요. 선물을 고르면 위모가 대신 사서 전하고 전달 인증도 보내 드려요.",
  },
];

export function VolunteerJourney() {
  return (
    <section id="how" className="mx-auto max-w-xl scroll-mt-3 px-5 py-12 sm:px-8 sm:py-16 lg:max-w-6xl">
      <h2 className="text-[1.65rem] leading-[1.32] font-extrabold tracking-[-0.045em] sm:text-4xl lg:text-center">
        이렇게 시작해 보세요
      </h2>
      <ol className="mt-8 grid gap-x-14 lg:mt-12 lg:grid-flow-col lg:grid-rows-[repeat(4,auto)]">
        {steps.map(({ title, description }, index) => (
          <li key={title} className="group relative flex items-start gap-3 pb-7 last:pb-0 sm:gap-4 lg:[&:nth-child(4)]:pb-0">
            <span aria-hidden="true" className="absolute inset-y-0 left-4 w-px bg-wemo-orange-200 group-last:hidden lg:group-[:nth-child(4)]:hidden" />
            <span aria-hidden="true" className="relative grid size-8 shrink-0 place-items-center rounded-full bg-wemo-orange-100 text-sm font-extrabold text-wemo-orange-800 tabular-nums group-last:bg-wemo-coral-700 group-last:text-wemo-card">
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="min-w-0 pt-0.5">
              <h3 className="text-lg leading-7 font-extrabold tracking-tight text-balance">{title}</h3>
              <p className="mt-1 text-[0.95rem] leading-relaxed text-pretty text-wemo-muted sm:text-base">{description}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="mt-7 space-y-1 rounded-2xl bg-wemo-orange-50 px-5 py-4 text-sm leading-relaxed text-pretty text-wemo-muted lg:text-center">
        <p>결제 전에 물품값과 <strong className="text-wemo-orange-800">배달비 (수수료)</strong>를 따로 보여 드려요.</p>
        <p>체험용 포인트를 사용하며 구매와 배송, 전달 인증은 모두 모의로 진행해요.</p>
        <p>재체험을 원하실 경우 <strong className="whitespace-nowrap text-wemo-orange-800">설정 - 다시 체험하기</strong>를 선택해주세요.</p>
      </div>
    </section>
  );
}
