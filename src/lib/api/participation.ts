import { appFetch } from "./app-fetch";
import type { ApiError } from "./onboarding";
import type { PodCard } from "./pods";

export type Wallet = {
  pointBalance: number;
  heldPoints: number;
  pointsPerWon: number;
  participantDepositPoints: number;
  creatorDepositPoints: number;
};

export type Application = {
  applicationId: string;
  pod: PodCard;
  status: "APPLIED" | "CANCELLED";
  canCancel: boolean;
  createdAt: string;
  deposit: {
    id: string;
    podId: string;
    role: "PARTICIPANT" | "CREATOR";
    amount: number;
    status: "HELD" | "RETURNABLE" | "RETURNED" | "DONATED" | "FORFEITED";
  };
};

export type RequestError = ApiError & { shortfallPoints?: number };
export type Result<T> = { data: T; nextCursor?: string | null } | { error: RequestError };

export async function request<T>(url: string, options: RequestInit): Promise<Result<T>> {
  try {
    const response = await appFetch(url, { cache: "no-store", ...options });
    const body = await response.json();
    if (response.ok && body?.data != null) return body;
    if (!response.ok && body?.error?.code && body.error.message) return { error: body.error };
  } catch {
    // A lost response may still have committed. Retry with the same request key.
  }
  return { error: { code: "UNAVAILABLE", message: "연결을 확인하고 다시 시도해 주세요." } };
}

export function getWallet(signal: AbortSignal) {
  return request<Wallet>("/api/me/wallet", { signal });
}

export function getApplications(signal: AbortSignal, cursor?: string) {
  const query = cursor ? "?cursor=" + encodeURIComponent(cursor) : "";
  return request<Application[]>("/api/me/applications" + query, { signal });
}

export type Action =
  | { type: "verify"; name: string; birthDate: string }
  | { type: "charge"; amountWon: number }
  | { type: "refund"; points: number }
  | { type: "apply"; podId: string };

export function submitAction(action: Action, key: string) {
  const headers = { "Idempotency-Key": key };
  const post = <T>(path: string, data: object) => request<T>("/api/me/" + path, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  switch (action.type) {
    case "verify":
      return post<{ identityVerified: true }>("identity", { name: action.name, birthDate: action.birthDate });
    case "charge":
      return post<{ creditedPoints: number; pointBalance: number }>("charges", { amountWon: action.amountWon });
    case "refund":
      return post<{ points: number; status: "REQUESTED" }>("refund-requests", { points: action.points });
    case "apply":
      return request<{ hasApplied: true; pointBalance: number }>(
        "/api/pods/" + encodeURIComponent(action.podId) + "/applications", { method: "POST", headers },
      );
  }
}

// Never accept a return URL, only a single pod identifier.
export function safePodId(id: unknown) {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(id) ? id : null;
}

export function withPod(path: "/verify" | "/wallet" | "/onboarding", podId: string | null) {
  return podId ? path + "?podId=" + encodeURIComponent(podId) : path;
}
