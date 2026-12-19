import Link from "next/link";
import type { PodActivityLink } from "@/lib/api/pod-links";
import type { ManagedPod } from "@/lib/api/pod-creation";
import { points, secondary } from "../ParticipationView";
import { PodLabels, PodTime } from "../pods/PodListView";

const statusLabels = {
  HELD: "예치 중", RETURNABLE: "반환 가능", RETURNED: "반환 완료", DONATED: "기부 완료", FORFEITED: "몰수",
};

export default function ManagedPodsView({ items, hasMore, onMore }: {
  items: (ManagedPod & { activity: PodActivityLink })[]; hasMore: boolean; onMore: () => void;
}) {
  return (
    <>
      <nav className="flex flex-wrap justify-between gap-3">
        <Link href="/pods/new" className={secondary}>＋ 새 봉사팟 만들기</Link>
        <Link href="/wallet" className={secondary}>포인트 지갑</Link>
      </nav>
      {items.length ? (
        <ul className="space-y-3">
          {items.map(({ pod, deposit, activity }) => (
            <li key={pod.id} className="overflow-hidden rounded-2xl border border-wemo-border bg-wemo-card">
              <Link href={"/pods/" + encodeURIComponent(pod.id)}
                className="block space-y-2 p-5">
                <PodLabels pod={pod} />
                <h2 className="text-lg font-bold">{pod.title}</h2>
                <p className="text-sm text-wemo-muted"><PodTime value={pod.startsAt} /></p>
                <p className="text-sm">신청 {pod.applicantCount}명 · 최소 {pod.minParticipants}명</p>
                <p className="border-t border-wemo-border pt-3 text-sm font-semibold">
                  {deposit ? "모집자 보증금 " + points(deposit.amount) + " · " + statusLabels[deposit.status]
                    : "기관 모집자 보증금 면제"}
                </p>
              </Link>
              {activity && (
                <Link href={activity.href} className={secondary + " w-full bg-wemo-orange-50 py-3"}>
                  {activity.label}
                </Link>
              )}
              {deposit && (
                <Link href={"/deposits/" + deposit.id} className={secondary + " w-full py-3"}>
                  모집자 보증금 내역
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl bg-wemo-gradient-soft p-6 text-center">
          <p className="font-bold">아직 만든 봉사팟이 없어요.</p>
          <p className="mt-2 text-sm">관심사나 재능을 적으면 AI가 첫 모집글을 함께 써 줘요.</p>
        </div>
      )}
      {hasMore && <button type="button" className={secondary} onClick={onMore}>더 보기</button>}
    </>
  );
}
