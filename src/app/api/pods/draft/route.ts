import { generateDraft, parseDraft } from "@/lib/ai/pod-draft";
import { failure, isSameOrigin } from "@/lib/supabase/profile";
import { profileSession } from "@/lib/supabase/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return failure(403, "FORBIDDEN", "위모 페이지에서 다시 시도해 주세요.");
  }
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return failure(401, "UNAUTHENTICATED", "로그인 정보를 확인해 주세요.");
    if (session.failure === 429) return failure(429, "RATE_LIMITED", "잠시 후 다시 시도해 주세요.");
    if (session.failure) return failure(503, "SESSION_UNAVAILABLE", "계정에 연결할 수 없어요.");

    const input = await parseDraft(request);
    if (input instanceof Response) return input;

    // Read only. The normal /me flow can also settle deposits for expired pods.
    const { data, error } = await session.db.from("profiles").select("id")
      .eq("id", session.userId).abortSignal(AbortSignal.timeout(6000)).maybeSingle();
    if (error) throw error;
    if (!data) return failure(404, "PROFILE_INCOMPLETE", "동네를 먼저 선택해 주세요.");

    if (input.organizerType === "ORGANIZATION") {
      const approval = await session.db.rpc("can_draft_as_org").abortSignal(AbortSignal.timeout(6000));
      if (approval.error) throw approval.error;
      if (approval.data !== true) {
        return failure(403, "ORG_NOT_APPROVED", "승인된 기관 담당자만 기관팟 초안을 만들 수 있어요.");
      }
    }
    return await generateDraft(input, session.userId, request.signal);
  } catch {
    return failure(503, "UNAVAILABLE", "계정 정보를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
  }
}
