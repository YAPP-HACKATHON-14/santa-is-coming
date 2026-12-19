import { appFetch } from "./app-fetch";

export const organizers = ["INDIVIDUAL", "ORGANIZATION"] as const;
export type Organizer = (typeof organizers)[number];

export const podStates = [
  "RECRUITING", "CONFIRMED", "CANCELLED", "AWAITING_ATTENDANCE", "ATTENDANCE_CONFIRMED",
] as const;

export type PodCard = {
  id: string;
  title: string;
  startsAt: string;
  organizerType: Organizer;
  neighborhood: string;
  status: (typeof podStates)[number];
  applicantCount: number;
  minParticipants: number;
  remainingSeats: number | null;
  recruitDeadline: string;
  hasApplied: boolean;
};

export type PodDetail = PodCard & {
  description: string;
  organizer: { id: string; nickname: string; profileImageUrl: string | null };
  place: string;
  ageLimit:
    | { type: "NONE" }
    | { type: "ADULT_ONLY"; reason: string }
    | { type: "RANGE"; min: number; max: number; reason: string };
  maxParticipants: number | null;
  eligibility: "AVAILABLE" | "LOGIN_REQUIRED" | "NEEDS_VERIFICATION" | "AGE_RESTRICTED"
    | "ALREADY_APPLIED" | "CLOSED" | "FULL" | "ORGANIZER";
  eligibilityReason: string | null;
  depositPoints: number;
  myApplicationId: string | null;
  canManageAttendance: boolean;
  targetInfo: string | null;
  safetyNotice: string | null;
  wishlistEnabled: boolean;
};

export type PodPage = { data: PodCard[]; nextCursor: string | null };

type Failed = { error: { code: string; message: string } };

async function load<T>(url: string, signal: AbortSignal): Promise<T | Failed> {
  try {
    const response = await appFetch(url, { signal, cache: "no-store" });
    const body = await response.json();
    if (response.ok && body?.data) return body;
    if (!response.ok && body?.error?.message) return { error: body.error };
  } catch {
    // The caller ignores aborted requests after changing filters.
  }
  return { error: { code: "UNAVAILABLE", message: "봉사팟을 불러오지 못했어요. 연결을 확인해 주세요." } };
}

export function listPods(filters: string, cursor: string | null, signal: AbortSignal) {
  const query = new URLSearchParams(filters);
  query.set("limit", "6");
  if (cursor) query.set("cursor", cursor);
  return load<PodPage>("/api/pods?" + query, signal);
}

export function getPod(id: string, signal: AbortSignal) {
  return load<{ data: PodDetail }>("/api/pods/" + encodeURIComponent(id), signal);
}
