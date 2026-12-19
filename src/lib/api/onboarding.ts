import { appFetch } from "./app-fetch";

export type Onboarding = {
  region: string;
  nickname?: string;
  bio?: string;
  talents?: string[];
  keywords?: string[];
};

export type OnboardingForm = Record<keyof Onboarding, string>;

export type Me = Required<Onboarding> & {
  id: string;
  publicId: string;
  isOperator: boolean;
  profileImageUrl: string | null;
  identityVerified: boolean;
  pointBalance: number;
  orgStatus: "NONE" | "EMAIL_VERIFIED" | "APPROVED";
  organization: { id: string; name: string; neighborhood: string; address: string } | null;
};

export type ApiError = { code: string; message: string; field?: string };
type Result = { data: Me } | { error: ApiError };

async function requestProfile(url: string, options: RequestInit): Promise<Result> {
  try {
    const response = await appFetch(url, { cache: "no-store", ...options });
    const body = await response.json();
    if (response.ok && body?.data?.id) return { data: body.data };
    if (!response.ok && body?.error?.code) return { error: body.error };
  } catch {
    // Network and gateway failures leave the form intact for retry.
  }
  return { error: { code: "UNAVAILABLE", message: "연결을 확인하고 다시 시도해 주세요." } };
}

export function getMe(signal: AbortSignal) {
  return requestProfile("/api/me", { signal });
}

export function saveOnboarding(input: Onboarding) {
  return requestProfile("/api/onboarding", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
}
