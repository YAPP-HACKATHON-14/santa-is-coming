import Link from "next/link";
import { Button } from "@/components/Button";
import type { PodActivityLink } from "@/lib/api/pod-links";
import type { Application } from "@/lib/api/participation";
import { points, secondary } from "../ParticipationView";
import { PodTime } from "../pods/PodListView";

const depositLabels = {
  HELD: "예치 중", RETURNABLE: "반환 가능", RETURNED: "반환 완료", DONATED: "기부 완료", FORFEITED: "몰수",
};

const podLabels = {
  RECRUITING: "신청 완료 · 성사 대기", CONFIRMED: "모집 성사", CANCELLED: "모집 취소",
  AWAITING_ATTENDANCE: "출석 확인 중", ATTENDANCE_CONFIRMED: "활동 완료",
};

export default function ApplicationsView({ items, hasMore, onMore, selected, onSelect, onConfirm, busy, error, retrying }: {
  selected: string | null; onSelect: (id: string | null) => void; onConfirm: () => void;
  busy: boolean; retrying: boolean; error?: string;
  items: (Application & { activity: PodActivityLink })[]; hasMore: boolean; onMore: () => void;
}) {
  return (
    <>
      <Link className={secondary} href="/wallet">포인트 지갑 보기</Link>
      {items.length ? (
        <ul className="space-y-3">
          {items.map(({ applicationId, status, pod, deposit, activity, canCancel }) => (
            <li key={applicationId} className="overflow-hidden rounded-2xl border border-wemo-border bg-wemo-card">
              <Link href={"/pods/" + encodeURIComponent(pod.id)} className="block space-y-2 p-5">
                <p className="text-sm font-bold text-wemo-primary">
                  {status === "CANCELLED" ? "신청 취소" : podLabels[pod.status]}
                </p>
                <h2 className="text-lg font-bold">{pod.title}</h2>
                <p className="text-sm text-wemo-muted"><PodTime value={pod.startsAt} /> · {pod.neighborhood}</p>
                <p className="border-t border-wemo-border pt-2 text-sm font-semibold">
                  보증금 {points(deposit.amount)} · {depositLabels[deposit.status]}
                </p>
              </Link>
              {canCancel && (selected === applicationId ? (
                <div className="space-y-3 bg-wemo-orange-50 p-4">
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
                <button className={secondary + " w-full border-t border-wemo-border"}
                  type="button" disabled={busy || retrying} onClick={() => onSelect(applicationId)}>신청 취소하기</button>
              ))}
              {activity && (
                <Link href={activity.href} className={secondary + " w-full bg-wemo-orange-50 py-3"}>
                  {activity.label}
                </Link>
              )}
              {deposit.status !== "HELD" && (
                <Link className={secondary + " w-full py-3"} href={"/deposits/" + deposit.id}>
                  {deposit.status === "RETURNABLE" ? "보증금 정산하기"
                    : deposit.status === "DONATED" ? "기부 내역·증빙 확인" : "보증금 내역 보기"}
                </Link>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <div className="rounded-2xl bg-wemo-card p-6 text-center">
          <p>아직 신청한 봉사팟이 없어요.</p>
          <Link className={secondary} href="/pods?region=">전체 봉사팟 둘러보기</Link>
        </div>
      )}
      {hasMore && <button className={secondary} disabled={busy || retrying} type="button" onClick={onMore}>신청 내역 더 보기</button>}
    </>
  );
}
