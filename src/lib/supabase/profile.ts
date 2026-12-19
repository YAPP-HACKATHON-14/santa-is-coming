import "server-only";

import type { Me, Onboarding } from "@/lib/api/onboarding";
import { profileSession } from "./session";

const headers = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
  Pragma: "no-cache",
  Expires: "0",
};

export function failure(status: number, code: string, message: string, field?: string) {
  return Response.json({ error: { code, message, field } }, { status, headers });
}

const columns = "id,region,nickname,bio,talents,keywords";

export async function profileResponse(input?: Onboarding) {
  try {
    const session = await profileSession(input !== undefined);
    if (session.failure === 401) {
      return failure(401, "UNAUTHENTICATED", "로그인 정보를 확인할 수 없어요. 다시 접속해 주세요.");
    }
    if (session.failure === 429) {
      return failure(429, "RATE_LIMITED", "요청이 많아요. 잠시 후 다시 시도해 주세요.");
    }
    if (session.failure) {
      return failure(503, "SESSION_UNAVAILABLE", "계정 연결에 실패했어요. 다시 시도해 주세요.");
    }

    const profiles = session.db.from("profiles");
    // The DB supplies auth.uid() and defaults. Omitted fields stay unchanged on conflict.
    const query = input
      ? profiles.upsert(input, { onConflict: "id" }).select(columns)
      : profiles.select(columns).eq("id", session.userId);
    const { data, error, status } = await query.abortSignal(AbortSignal.timeout(6000)).maybeSingle();
    if (status === 403) return failure(403, "FORBIDDEN", "프로필에 접근할 수 없어요.");
    if (error) throw error;
    if (!data && !input) return failure(404, "PROFILE_INCOMPLETE", "동네를 먼저 선택해 주세요.");
    if (!data || data.id !== session.userId) throw new Error("Missing profile");

    // S1 only. Replace these defaults when verification, wallet and organizations ship.
    const me: Me = {
      ...data,
      profileImageUrl: null,
      identityVerified: false,
      pointBalance: 0,
      orgStatus: "NONE",
      organization: null,
    };
    return Response.json({ data: me }, { headers });
  } catch {
    return failure(503, "UNAVAILABLE", "프로필을 처리하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
