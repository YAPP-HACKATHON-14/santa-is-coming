import { request, type Application } from "./participation";
import type { Person, Review } from "./pod-activity";
import type { Organizer } from "./pods";

export const ledgerKinds = [
  "CHARGE", "DEPOSIT_HOLD", "DEPOSIT_RETURN", "DEPOSIT_FORFEIT",
  "DONATION", "DONATION_CANCEL", "REFUND_REQUEST",
] as const;

export type LedgerKind = (typeof ledgerKinds)[number];
export type LedgerEntry = {
  id: string;
  type: LedgerKind;
  amount: number;
  balanceDelta: number;
  balanceAfter: number;
  podId: string | null;
  depositId: string | null;
  donationId: string | null;
  createdAt: string;
};

export type ProfilePod = { id: string; title: string; startsAt: string };
export type PublicProfile = Person & {
  organizerType: Organizer;
  bio: string;
  talents: string[];
  activePods: ProfilePod[];
  completedPods: ProfilePod[];
  receivedReviews: Review[];
};

export type CancelledApplication = {
  applicationId: string;
  status: "CANCELLED";
  hasApplied: false;
  deposit: Application["deposit"];
  pointBalance: number;
};

export function getHistory(signal: AbortSignal, type?: LedgerKind, cursor?: string) {
  const query = new URLSearchParams();
  if (type) query.set("type", type);
  if (cursor) query.set("cursor", cursor);
  return request<LedgerEntry[]>("/api/me/history" + (query.size ? "?" + query : ""), { signal });
}

export function getPublicProfile(id: string, signal: AbortSignal) {
  return request<PublicProfile>("/api/profiles/" + encodeURIComponent(id), { signal });
}

export function cancelApplication(podId: string, applicationId: string, key: string) {
  const path = "/api/pods/" + encodeURIComponent(podId) + "/applications/" + encodeURIComponent(applicationId);
  return request<CancelledApplication>(path, { method: "DELETE", headers: { "Idempotency-Key": key } });
}
