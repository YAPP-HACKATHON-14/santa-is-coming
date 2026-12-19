import Link from "next/link";
import { ChristmasGift } from "./ChristmasGift";

export function CompletionLink({ podId }: { podId: string }) {
  return (
    <Link
      href={"/santa?podId=" + encodeURIComponent(podId)}
      className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-wemo-orange-50 px-3 py-2 text-sm font-bold text-wemo-coral-800 hover:bg-wemo-orange-100 focus-visible:outline-2 focus-visible:outline-wemo-primary"
    >
      <ChristmasGift className="size-6 shrink-0" />
      봉사 완료 체험하기
      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none">
        <path d="m6 3 5 5-5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}
