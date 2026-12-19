import Link from "next/link";
import { points } from "@/app/ParticipationView";

export function WalletLink({ balance }: { balance?: number }) {
  const amount = balance === undefined ? null : points(balance);
  return (
    <Link
      href="/wallet"
      aria-label={amount ? "포인트 지갑 " + amount : "포인트 지갑"}
      className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-wemo-orange-700"
    >
      <span className={amount
        ? "inline-flex items-center gap-1.5 rounded-full bg-wemo-orange-50 px-3 py-2 text-sm font-extrabold text-wemo-orange-900 tabular-nums transition-colors hover:bg-wemo-orange-100"
        : "grid size-11 place-items-center rounded-full hover:bg-wemo-orange-50"}>
        <svg aria-hidden="true" className={amount ? "size-[18px] text-wemo-orange-700" : "size-[22px]"} viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 8H5a2 2 0 0 1-.4-4L16 2v6M3 6v12a3 3 0 0 0 3 3h13a2 2 0 0 0 2-2v-2m0-5v-2a2 2 0 0 0-2-2" />
          <path d="M21 12h-4.5a2.5 2.5 0 0 0 0 5H21a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1Z" />
        </svg>
        {amount}
      </span>
    </Link>
  );
}
