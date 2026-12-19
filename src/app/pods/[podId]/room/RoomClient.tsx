"use client";

import { useCallback } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { getRoom, type Room } from "@/lib/api/pod-activity";
import { podActivityLink } from "@/lib/api/pod-links";
import { getPod, type PodDetail } from "@/lib/api/pods";
import type { Result } from "@/lib/api/participation";
import { ClosedRoomView, RoomView } from "./RoomView";

type RoomData = { pod: PodDetail; room: Room | null };

export default function RoomClient({ podId }: { podId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(async (signal): Promise<Result<RoomData>> => {
    const room = await getRoom(podId, signal);
    if ("error" in room && room.error.code !== "ROOM_CLOSED") return room;
    // Reading the room may advance the pod to attendance. Read its status afterwards.
    const pod = await getPod(podId, signal);
    if ("error" in pod) return pod;
    return { data: { pod: pod.data, room: "data" in room && pod.data.status === "CONFIRMED" ? room.data : null } };
  }, [podId]));

  if (result && "data" in result) {
    const { pod, room } = result.data;
    if (room) return <RoomView room={room} title={pod.title} />;
    const link = pod.status === "CONFIRMED" ? null : podActivityLink(pod, pod.canManageAttendance);
    return <ClosedRoomView pod={pod} link={link} onRetry={onRetry} />;
  }
  return (
    <ParticipationView title="팟 방" podId={podId}>
      <RequestState error={result?.error} podId={podId} onRetry={onRetry} />
    </ParticipationView>
  );
}
