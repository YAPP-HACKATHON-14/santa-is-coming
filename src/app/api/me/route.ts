import { failure, isSameOrigin, profileResponse } from "@/lib/supabase/profile";

export function GET(request: Request) {
  if (!isSameOrigin(request)) return failure(403, "FORBIDDEN", "위모 페이지에서 다시 시도해 주세요.");
  if (new URL(request.url).searchParams.size) {
    return failure(422, "INVALID_FIELD", "조회 조건을 확인해 주세요.");
  }
  return profileResponse();
}
