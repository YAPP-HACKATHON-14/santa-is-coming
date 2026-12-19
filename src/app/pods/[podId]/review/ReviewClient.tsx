"use client";

import { useCallback, useState } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { getMyAttendance, postReview, type MyAttendance, type Review } from "@/lib/api/pod-activity";
import type { Result } from "@/lib/api/participation";
import { getPod, type PodDetail } from "@/lib/api/pods";
import { ReviewForm, ReviewUnavailable, SavedReview } from "./ReviewView";

type ReviewData = { mine: MyAttendance; pod: PodDetail };

export default function ReviewClient({ podId }: { podId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(async (signal): Promise<Result<ReviewData>> => {
    const [mine, pod] = await Promise.all([getMyAttendance(podId, signal), getPod(podId, signal)]);
    if ("error" in mine) return mine;
    if ("error" in pod) return pod;
    return { data: { mine: mine.data, pod: pod.data } };
  }, [podId]));

  return (
    <ParticipationView title="활동 후기" podId={podId}>
      {result && "data" in result ? <ReviewEditor {...result.data} onRefresh={onRetry} />
        : result?.error.code === "ATTENDANCE_NOT_OPEN" ? <ReviewUnavailable podId={podId} />
        : <RequestState error={result?.error} onRetry={onRetry} podId={podId} />}
    </ParticipationView>
  );
}

function ReviewEditor({ pod, mine, onRefresh }: ReviewData & { onRefresh: () => void }) {
  const [saved, setSaved] = useState(mine.review);
  const [body, setBody] = useState("");
  const { submit, error, busy, retrying, clearError } = usePodActivityWrite<Review>();
  if (mine.status !== "ATTENDED" || error?.code === "NOT_ATTENDED") return <ReviewUnavailable podId={pod.id} />;
  if (saved) return (
    <SavedReview
      title={pod.title}
      review={saved}
      depositId={mine.depositId}
      showWishlist={pod.organizerType === "ORGANIZATION" && pod.wishlistEnabled}
    />
  );

  const trimmed = body.trim();
  const length = [...trimmed].length;
  const valid = length > 0 && length <= 500;

  async function save() {
    if (!valid || busy) return;
    const review = await submit((key) => postReview(pod.id, { body: trimmed }, key));
    if (review) setSaved(review);
  }

  return (
    <ReviewForm
      title={pod.title} target={pod.organizer.nickname}
      body={body} length={length} valid={valid}
      error={error} busy={busy} retrying={retrying}
      onChange={(value) => { setBody(value); clearError(); }}
      onSave={save} onRefresh={onRefresh}
    />
  );
}
