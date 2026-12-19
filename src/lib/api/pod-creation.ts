import { request, type Application } from "./participation";
import type { Organizer, PodCard, PodDetail } from "./pods";

export type DraftInput = {
  organizerType: Organizer;
  brief: string;
  minParticipants?: number;
  targetInfo?: string;
  safetyNotice?: string;
};

export type Draft = { title: string; description: string };
export type CreatePod = Draft & {
  startsAt: string;
  minParticipants: number;
  maxParticipants?: number;
  ageLimit?: PodDetail["ageLimit"];
} & (
  | { organizerType: "INDIVIDUAL"; neighborhood: string; place: string }
  | { organizerType: "ORGANIZATION"; targetInfo: string; safetyNotice: string; wishlistEnabled: boolean }
);

type CreatorDeposit = (Application["deposit"] & { role: "CREATOR" }) | null;
export type CreatedPod = { pod: PodDetail; deposit: CreatorDeposit; pointBalance: number };
export type ManagedPod = { pod: PodCard; deposit: CreatorDeposit; canManageAttendance: boolean };

export function generateDraft(input: DraftInput, signal?: AbortSignal) {
  return request<Draft>("/api/pods/draft", {
    method: "POST", headers: { "Content-Type": "application/json" }, signal,
    body: JSON.stringify(input),
  });
}

export function createPod(input: CreatePod, key: string) {
  return request<CreatedPod>("/api/pods", {
    method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(input),
  });
}

export function getManagedPods(signal: AbortSignal, cursor?: string) {
  const query = cursor ? "?cursor=" + encodeURIComponent(cursor) : "";
  return request<ManagedPod[]>("/api/me/pods" + query, { signal });
}
