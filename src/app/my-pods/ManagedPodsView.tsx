import { ButtonLink } from "@/components/Button";
import { PodHistoryCard } from "@/components/PodHistoryCard";
import { HistoryEmpty } from "@/components/PodHistoryView";
import type { PodActivityLink } from "@/lib/api/pod-links";
import type { ManagedPod } from "@/lib/api/pod-creation";
import { secondary } from "../ParticipationView";

export default function ManagedPodsView({ items, hasMore, onMore }: {
  items: (ManagedPod & { activity: PodActivityLink })[]; hasMore: boolean; onMore: () => void;
}) {
  if (!items.length) return <HistoryEmpty tab="my-pods" />;

  return (
    <>
      <ul className="space-y-4">
        {items.map(({ pod, deposit, activity }) => (
          <PodHistoryCard key={pod.id} pod={pod} deposit={deposit} activity={activity} />
        ))}
      </ul>
      {hasMore && <button type="button" className={secondary + " w-full"} onClick={onMore}>더 보기</button>}
      <ButtonLink href="/pods/new#top" className="w-full gap-2">
        <span aria-hidden="true" className="text-xl">＋</span>새 봉사팟 만들기
      </ButtonLink>
    </>
  );
}
