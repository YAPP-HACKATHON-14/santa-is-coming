"use client";

import { useState, useSyncExternalStore } from "react";
import { reset, start, type Scenario } from "@/lib/preview/state";

type Screen = [label: string, path: string, scenario?: Scenario];
const groups: { title: string; number: string; screens: Screen[] }[] = [
  {
    title: "시작과 탐색", number: "S1–3",
    screens: [
      ["첫 방문 · 통계 카드", "/", "welcome"], ["참여 방법 · 8단계", "/about#how", "myPods"],
      ["동네 설정 · 모의 위치", "/onboarding", "welcome"],
      ["성수동 봉사팟", "/pods?region=성수동"],
      ["내 동네 홈", "/", "myPods"], ["비로그인 둘러보기", "/pods?region=", "welcome"],
      ["전체 봉사팟", "/pods?region="], ["검색 결과 없음", "/pods?region=새싹동"],
      ["모집 상세", "/pods/:id"], ["정원 마감", "/pods/:id", "full"],
    ],
  },
  {
    title: "신청과 보증금", number: "S4–6",
    screens: [
      ["본인인증", "/verify?podId=:id", "verify"], ["신청 가능", "/pods/:id/apply"],
      ["잔액 부족", "/pods/:id/apply", "low"], ["신청 완료", "/pods/:id?applied=1", "applied"],
      ["지갑 · 충전과 환불", "/wallet"], ["충전 후 신청", "/wallet?podId=:id", "low"],
    ],
  },
  {
    title: "팟 만들기", number: "S12",
    screens: [
      ["인증 전 개인팟", "/pods/new", "verify"], ["개인팟 작성", "/pods/new"], ["기관팟 작성", "/pods/new", "org"],
      ["AI 초안 완성", "/pods/new", "draft"], ["등록 잔액 부족", "/pods/new", "low"], ["작성 중 충전", "/wallet?intent=create", "low"],
    ],
  },
  {
    title: "내 팟 확인하기", number: "S2",
    screens: [
      ["내 신청 내역", "/applications", "myPods"], ["내가 만든 팟", "/my-pods", "myPods"],
      ["신청 내역 없음", "/applications"], ["모집 내역 없음", "/my-pods"],
    ],
  },
  {
    title: "봉사와 후기", number: "S7–9",
    screens: [
      ["팟 방", "/pods/:id/room", "room"], ["출석 관리", "/pods/:id/attendance", "manager"],
      ["내 출석", "/pods/:id/attendance", "attended"], ["후기 작성", "/pods/:id/review", "attended"],
      ["후기 완료", "/pods/:id/review", "reviewed"],
    ],
  },
  {
    title: "보증금 정산과 기부", number: "S10–11",
    screens: [
      ["봉사 완료 · 산타 선물 체험", "/santa", "welcome"],
      ["개인팟 보증금 반환", "/deposits/:id", "attended"],
      ["기관팟 물품 기부 · 일반 정산", "/deposits/:id", "donate"],
      ["기부 완료 · 증빙", "/donations/:id", "donated"],
    ],
  },
  {
    title: "설정과 기관 관리", number: "S13–14",
    screens: [
      ["위시리스트 미리보기", "/settings/organization-demo", "settings"],
      ["기관 모의 인증", "/settings", "settings"], ["기존 신청 이어서 승인", "/settings", "pending"],
      ["승인된 기관", "/settings"], ["기관 승인 관리", "/admin/organization-requests", "operator"],
      ["위시리스트 관리", "/wishlist", "wishlist"], ["기관 권한 없음", "/wishlist", "settings"],
      ["다시 체험하기", "/settings", "ledger"],
    ],
  },
  {
    title: "이력과 프로필", number: "S15–16",
    screens: [
      ["마감 전 신청 취소", "/applications", "applied"],
      ["포인트 이력 · 기부 증빙", "/history", "ledger"], ["거래 이력 없음", "/history", "emptyLedger"],
      ["개인 프로필 · 받은 후기", "/profiles/u_preview", "reviewed"],
      ["기관 프로필", "/profiles/o_preview_4", "donated"],
    ],
  },
];

const subscribe = () => () => {};

export default function PreviewMenu() {
  // On the first local compilation the menu can paint before click handlers attach.
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [message, setMessage] = useState("");
  function open(screen?: Screen) {
    try {
      if (!screen) {
        reset();
        setMessage("이 탭의 목업을 초기화했어요.");
        return;
      }
      const [, path, scenario = "default"] = screen;
      const podId = start(scenario);
      window.location.assign(path.replace(":id", podId));
    } catch {
      setMessage("이 탭에서 사이트 저장을 허용한 뒤 다시 시도해 주세요.");
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-5 pt-8 pb-14 break-keep text-wemo-ink sm:pt-12">
      <header className="mb-7">
        <div className="flex items-center gap-2 text-base font-black tracking-tight">
          <span className="tracking-[0.12em]">WEMO</span>
          <span className="rounded-full bg-wemo-blue-100 px-2 py-1 text-xs font-bold text-wemo-blue-900">LOCAL</span>
        </div>
        <h1 className="mt-5 text-3xl font-black tracking-tight">화면 미리보기</h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-wemo-muted">
          화면을 고르면 이 탭의 예시 데이터가 새로 설정돼요. 신청과 충전은 실제로 처리되지 않고, AI 초안은 예시 문구로 채워져요.
        </p>
      </header>
      <div className="grid gap-4 sm:grid-cols-2">
        {groups.map(({ title, number, screens }) => (
          <section key={title} className="rounded-3xl border border-wemo-border bg-wemo-card p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">{title}</h2>
              <span className="text-xs font-semibold text-wemo-muted">{number}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {screens.map(screen => (
                <button type="button" disabled={!ready} key={screen[0]} onClick={() => open(screen)}
                  className="min-h-11 cursor-pointer rounded-xl bg-wemo-orange-50 px-3.5 text-sm font-semibold text-wemo-orange-950 transition-colors hover:bg-wemo-orange-100 focus-visible:outline-2 focus-visible:outline-wemo-info">
                  {screen[0]}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-wemo-muted">
        <button type="button" disabled={!ready} className="min-h-11 cursor-pointer font-semibold underline underline-offset-4" onClick={() => open()}>
          목업 초기화
        </button>
        <p role="status">{!ready ? "메뉴를 준비하고 있어요…" : message || "화면 상단의 ‘화면 선택’으로 돌아오세요."}</p>
      </footer>
    </main>
  );
}
