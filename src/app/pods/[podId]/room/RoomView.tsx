import Image from "next/image";
import Link from "next/link";
import { CompletionLink } from "@/components/CompletionLink";
import { ButtonLink } from "@/components/Button";
import { ParticipationView, secondary } from "@/app/ParticipationView";
import { PodTime } from "@/app/pods/PodListView";
import type { Room } from "@/lib/api/pod-activity";
import type { PodActivityLink } from "@/lib/api/pod-links";
import type { PodCard } from "@/lib/api/pods";

export function ClosedRoomView({ pod, link, onRetry }: {
  pod: PodCard; link: PodActivityLink; onRetry: () => void;
}) {
  return (
    <ParticipationView title={pod.title} podId={pod.id}>
      <p role="status">
        {pod.status === "CANCELLED" ? "모집이 취소되어 팟 방이 열리지 않아요."
          : link ? "활동이 끝나 팟 방이 닫혔어요."
          : "모집이 성사되면 활동 당일까지 팟 방을 이용할 수 있어요."}
      </p>
      {link ? <ButtonLink href={link.href} className="w-full">{link.label}</ButtonLink>
        : pod.status !== "CANCELLED" && <button className={secondary} onClick={onRetry}>다시 확인하기</button>}
    </ParticipationView>
  );
}

function Campfire() {
  return (
    <div aria-hidden="true" className="relative mx-auto my-4 grid h-44 w-full max-w-88 place-items-center">
      <div className="absolute top-8 h-32 w-48 rounded-full bg-wemo-engage/35 blur-2xl" />
      <svg viewBox="0 0 340 170" className="absolute inset-0 size-full">
        <path className="fill-wemo-blue-900" d="M10 144l17-34h-8l20-42 20 42h-8l17 34zm260 0 13-26h-7l18-38 18 38h-7l13 26z" />
        <path className="fill-wemo-blue-100/65" d="M66 31l2 6 6 2-6 2-2 6-2-6-6-2 6-2zm186 27 2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        <g className="fill-wemo-gold-300">
          <circle cx="97" cy="84" r="2" /><circle cx="216" cy="28" r="2.5" />
          <circle cx="289" cy="26" r="1.5" /><circle cx="115" cy="37" r="1.5" />
          <circle cx="235" cy="106" r="2" />
        </g>
        <ellipse cx="170" cy="147" rx="78" ry="9" className="fill-wemo-gold-500/20" />
        <path d="M131 132l78 15" className="stroke-wemo-orange-800" strokeWidth="12" strokeLinecap="round" />
        <path d="M131 147l78-15" className="stroke-wemo-orange-600" strokeWidth="12" strokeLinecap="round" />
      </svg>
      <Image src="/wemo_logo.svg" alt="" width={114} height={114} className="relative -translate-y-2" />
    </div>
  );
}

export function RoomView({ room, title }: { room: Room; title: string }) {
  return (
    <main className="min-h-dvh bg-wemo-blue-950 text-wemo-surface">
      <div className="mx-auto max-w-lg space-y-6 px-5 pt-3 pb-12 wrap-anywhere break-keep sm:pt-8">
        <div className="flex items-center justify-between">
          <Link className="inline-flex min-h-11 items-center gap-2 font-semibold" href={"/pods/" + room.podId}>
            <span aria-hidden="true">‹</span>봉사팟 상세
          </Link>
          <span className="rounded-full bg-wemo-gold-100/10 px-3 py-1 text-sm font-bold text-wemo-gold-300">모집 성사</span>
        </div>
        <header className="text-center">
          <h1 className="text-2xl font-extrabold tracking-tight">{title}</h1>
          <Campfire />
          <p className="font-semibold text-wemo-gold-200">우리, 여기서 만나요</p>
        </header>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3 rounded-2xl bg-wemo-card/10 p-5 font-semibold">
          <dt className="text-wemo-blue-200">일시</dt>
          <dd><PodTime value={room.startsAt} /></dd>
          <dt className="text-wemo-blue-200">장소</dt>
          <dd>{room.place}</dd>
        </dl>
        <section className="space-y-3">
          <h2 className="text-lg font-bold">함께하는 이웃 <span className="text-wemo-gold-300">{room.members.length}명</span></h2>
          <ul className="flex flex-wrap gap-2">
            {room.members.map((member) => (
              <li key={member.id} className="flex max-w-full items-center gap-2 rounded-full bg-wemo-card/10 px-3 py-2">
                <span className="size-2 shrink-0 rounded-full bg-wemo-gradient-brand" aria-hidden="true" />
                {member.nickname}
              </li>
            ))}
          </ul>
        </section>
        <CompletionLink podId={room.podId} />
        <Link href={"/pods/" + room.podId + "/attendance"} className="inline-flex min-h-11 items-center text-sm font-semibold text-wemo-blue-100">
          활동 후 출석 확인하기 <span aria-hidden="true" className="ml-2">›</span>
        </Link>
      </div>
    </main>
  );
}
