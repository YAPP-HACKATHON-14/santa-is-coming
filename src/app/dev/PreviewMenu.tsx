"use client";

import Image from "next/image";
import { useState } from "react";
import { reset, start, type Scenario } from "@/lib/preview/state";

type Screen = [label: string, path: string, scenario?: Scenario];
const groups: { title: string; number: string; screens: Screen[] }[] = [
  {
    title: "시작과 탐색", number: "S1–3",
    screens: [
      ["첫 방문", "/", "welcome"], ["동네 설정", "/onboarding", "welcome"],
      ["내 동네 홈", "/"], ["전체 봉사팟", "/pods"], ["검색 결과 없음", "/pods?region=새싹동"],
      ["모집 상세", "/pods/:id"], ["정원 마감", "/pods/:id", "full"],
    ],
  },
  {
    title: "신청과 보증금", number: "S4–6",
    screens: [
      ["본인인증", "/verify?podId=:id", "verify"], ["신청 가능", "/pods/:id/apply"],
      ["잔액 부족", "/pods/:id/apply", "low"], ["신청 완료", "/pods/:id", "applied"],
      ["지갑 · 충전과 환불", "/wallet"], ["충전 후 신청", "/wallet?podId=:id", "low"],
    ],
  },
  {
    title: "팟 만들기", number: "S12",
    screens: [
      ["개인팟 작성", "/pods/new"], ["기관팟 작성", "/pods/new", "org"],
      ["AI 초안 완성", "/pods/new", "draft"], ["등록 잔액 부족", "/pods/new", "low"],
    ],
  },
  {
    title: "내 활동", number: "내역",
    screens: [
      ["내 신청 내역", "/applications", "history"], ["신청 내역 없음", "/applications"],
      ["내가 만든 팟", "/my-pods", "managed"], ["모집 내역 없음", "/my-pods"],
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
      ["개인팟 보증금 반환", "/deposits/:id", "attended"],
      ["기관팟 물품 기부", "/deposits/:id", "donate"],
      ["기부 완료 · 증빙", "/donations/:id", "donated"],
    ],
  },
];

export default function PreviewMenu() {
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
          <Image src="/wemo_logo.svg" alt="" width={31} height={31} /> WEMO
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
                <button type="button" key={screen[0]} onClick={() => open(screen)}
                  className="min-h-11 cursor-pointer rounded-xl bg-wemo-orange-50 px-3.5 text-sm font-semibold text-wemo-orange-950 transition-colors hover:bg-wemo-orange-100 focus-visible:outline-2 focus-visible:outline-wemo-info">
                  {screen[0]}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <footer className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-wemo-muted">
        <button type="button" className="min-h-11 cursor-pointer font-semibold underline underline-offset-4" onClick={() => open()}>
          목업 초기화
        </button>
        <p role="status">{message || "화면 상단의 ‘화면 선택’으로 돌아오세요."}</p>
      </footer>
    </main>
  );
}
