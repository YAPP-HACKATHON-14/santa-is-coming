import { failure, isSameOrigin, privateHeaders } from "@/lib/supabase/profile";
import { clearSessionCookies, profileSession } from "@/lib/supabase/session";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "위모 페이지에서 다시 시도해 주세요.");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return failure(401, "UNAUTHENTICATED", "로그인 정보를 확인할 수 없어요.");
    if (session.failure === 429) return failure(429, "RATE_LIMITED", "잠시 후 다시 시도해 주세요.");
    if (session.failure) return failure(503, "SESSION_UNAVAILABLE", "계정에 연결할 수 없어요.");
    if (!session.isAnonymous) return failure(403, "FORBIDDEN", "익명 계정에서만 다시 체험할 수 있어요.");

    // A stale settings tab must not sign out the next visitor on a shared browser.
    if (request.headers.get("X-Wimo-User") !== session.userId) {
      return failure(409, "SESSION_CHANGED", "사용자가 바뀌었어요. 새로고침 후 다시 확인해 주세요.");
    }
    const reader = request.body?.getReader();
    if (new URL(request.url).searchParams.size || (reader && !(await reader.read()).done)) {
      void reader?.cancel().catch(() => {});
      return failure(422, "INVALID_FIELD", "추가 입력 없이 요청해 주세요.");
    }

    const { error } = await session.db.auth.signOut({ scope: "local" });
    if (error) throw error;
    await clearSessionCookies();
    return Response.json({ data: { restarted: true } }, { headers: privateHeaders });
  } catch {
    return failure(503, "SESSION_UNAVAILABLE", "체험을 종료하지 못했어요. 다시 시도해 주세요.");
  }
}
