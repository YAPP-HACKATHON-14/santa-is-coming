import type { PodCard } from "./pods";

export type PodActivityLink = { href: string; label: string } | null;

export function canPreviewCompletion(pod: PodCard) {
  return pod.status !== "CANCELLED" && pod.status !== "ATTENDANCE_CONFIRMED";
}

export function podActivityLink(pod: PodCard, manager: boolean): PodActivityLink {
  if (!manager && !pod.hasApplied) return null;
  const path = "/pods/" + encodeURIComponent(pod.id);
  if (pod.status === "CONFIRMED") return { href: path + "/room", label: "팟 방 들어가기" };
  if (pod.status === "AWAITING_ATTENDANCE" || pod.status === "ATTENDANCE_CONFIRMED") {
    return { href: path + "/attendance", label: manager ? "출석 관리하기" : "내 출석 확인하기" };
  }
  return null;
}
