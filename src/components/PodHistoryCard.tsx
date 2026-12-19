import Link from "next/link";
import { CompletionLink } from "./CompletionLink";
import type { ReactNode } from "react";
import { points } from "@/app/ParticipationView";
import { PodSummary } from "@/app/pods/PodListView";
import type { Application } from "@/lib/api/participation";
import { canPreviewCompletion, type PodActivityLink } from "@/lib/api/pod-links";
import type { PodCard } from "@/lib/api/pods";

const depositLabels = {
  HELD: "예치 중", RETURNABLE: "반환 가능", RETURNED: "반환 완료", DONATED: "기부 완료", FORFEITED: "몰수",
};

function Recruitment({ pod }: { pod: PodCard }) {
  const progress = Math.min(100, (pod.applicantCount / Math.max(1, pod.minParticipants)) * 100);
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
        <strong>신청 {pod.applicantCount}명</strong>
        <span className="text-wemo-muted">· 최소 {pod.minParticipants}명</span>
        {pod.status === "RECRUITING" && pod.remainingSeats !== null && (
          <span className="ml-auto font-semibold text-wemo-primary">{pod.remainingSeats}자리 남음</span>
        )}
      </div>
      {pod.status === "RECRUITING" && (
        <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-wemo-orange-50">
          <div className="h-full rounded-full bg-wemo-gradient-brand" style={{ width: progress + "%" }} />
        </div>
      )}
    </div>
  );
}

export function PodHistoryCard({ pod, application, deposit, activity, children }: {
  pod: PodCard;
  application?: Application["status"];
  deposit: Application["deposit"] | null;
  activity: PodActivityLink;
  children?: ReactNode;
}) {
  const organizer = application === undefined;
  const source = organizer ? "my-pods" : "applications";
  const status = application === "CANCELLED" ? "신청 취소"
    : !organizer && pod.status === "RECRUITING" ? "신청 완료 · 성사 대기" : undefined;
  const depositHref = deposit && (organizer || deposit.status !== "HELD") ? "/deposits/" + deposit.id + "#top" : null;
  const action = "flex min-h-12 flex-1 items-center justify-center rounded-xl bg-wemo-orange-50 px-2 py-2.5 text-center text-sm font-bold text-wemo-orange-800 hover:bg-wemo-orange-100 focus-visible:outline-wemo-orange-700";

  return (
    <li className="rounded-2xl border border-wemo-border bg-wemo-card transition-shadow hover:shadow-md hover:shadow-wemo-orange-100">
      <Link href={"/pods/" + encodeURIComponent(pod.id) + "?from=" + source + "#top"}
        className="block rounded-2xl p-5 pb-4 focus-visible:outline-wemo-orange-700">
        <PodSummary pod={pod} status={status} />
        {organizer && <Recruitment pod={pod} />}
        <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-wemo-border pt-3 text-sm">
          <span className="text-wemo-muted">{organizer ? "모집자 보증금" : "보증금"}</span>
          {deposit ? (
            <>
              <strong className="tabular-nums">{points(deposit.amount)}</strong>
              <span className="ml-auto font-semibold text-wemo-orange-700">{depositLabels[deposit.status]}</span>
            </>
          ) : <span className="ml-auto font-semibold text-wemo-blue-800">기관 면제</span>}
        </div>
      </Link>
      {(activity || depositHref) && (
        <div className="flex gap-2 px-4 pb-4">
          {activity && <Link href={activity.href + "#top"} className={action}>{activity.label}</Link>}
          {depositHref && deposit && (
            <Link className={action} href={depositHref}>
              {organizer ? "모집자 보증금 내역" : deposit.status === "RETURNABLE" ? "보증금 정산하기"
                : deposit.status === "DONATED" ? "기부 내역·증빙 확인" : "보증금 내역 보기"}
            </Link>
          )}
        </div>
      )}
      {application !== "CANCELLED" && canPreviewCompletion(pod) && (
        <div className="px-4 pb-4"><CompletionLink podId={pod.id} /></div>
      )}
      {children}
    </li>
  );
}
