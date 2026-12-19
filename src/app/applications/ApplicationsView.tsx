import { Button } from "@/components/Button";
import { PodHistoryCard } from "@/components/PodHistoryCard";
import { HistoryEmpty } from "@/components/PodHistoryView";
import type { PodActivityLink } from "@/lib/api/pod-links";
import type { Application } from "@/lib/api/participation";
import { points, secondary } from "../ParticipationView";

export default function ApplicationsView({ items, hasMore, onMore, selected, onSelect, onConfirm, busy, error, retrying }: {
  selected: string | null; onSelect: (id: string | null) => void; onConfirm: () => void;
  busy: boolean; retrying: boolean; error?: string;
  items: (Application & { activity: PodActivityLink })[]; hasMore: boolean; onMore: () => void;
}) {
  if (!items.length) return <HistoryEmpty tab="applications" />;

  return (
    <>
      <ul className="space-y-4">
        {items.map(({ applicationId, status, pod, deposit, activity, canCancel }) => (
          <PodHistoryCard key={applicationId} pod={pod} application={status} deposit={deposit} activity={activity}>
            {canCancel && (selected === applicationId ? (
              <div className="space-y-3 rounded-b-2xl bg-wemo-orange-50 p-4">
                <p className="font-bold">신청을 취소할까요?</p>
                <p className="text-sm">보증금 {points(deposit.amount)}가 지갑에 돌아와요. 마감 전에 자리가 남아 있으면 다시 신청할 수 있어요.</p>
                {error && <p role="alert" className="text-sm font-bold">{error}</p>}
                <Button className="w-full" disabled={busy} onClick={onConfirm}>
                  {busy ? "처리 중…" : retrying ? "취소 다시 시도" : "신청 취소 확정하기"}
                </Button>
                <button className={secondary + " w-full"} disabled={busy || retrying}
                  type="button" onClick={() => onSelect(null)}>신청 유지하기</button>
              </div>
            ) : (
              <button className="min-h-11 w-full rounded-b-2xl border-t border-wemo-border text-sm font-semibold text-wemo-muted hover:bg-wemo-orange-50 focus-visible:outline-wemo-orange-700"
                type="button" disabled={busy || retrying} onClick={() => onSelect(applicationId)}>신청 취소하기</button>
            ))}
          </PodHistoryCard>
        ))}
      </ul>
      {hasMore && <button className={secondary + " w-full"} disabled={busy || retrying} type="button" onClick={onMore}>신청 내역 더 보기</button>}
    </>
  );
}
