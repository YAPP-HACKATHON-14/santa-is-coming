import { z } from "zod";
import { failure, profileResponse } from "@/lib/supabase/profile";

const tagList = z.array(z.string().trim().min(1).max(20)).max(10)
  .transform((items) => [...new Set(items)]);

const onboarding = z.strictObject({
  region: z.string().trim().min(1).max(40),
  nickname: z.string().trim().min(1).max(20).optional(),
  bio: z.string().trim().max(200).optional(),
  talents: tagList.optional(),
  keywords: tagList.optional(),
});

const messages = {
  region: "활동 동네를 1~40자로 입력해 주세요.",
  nickname: "닉네임은 1~20자로 입력해 주세요.",
  bio: "자기소개는 200자까지 쓸 수 있어요.",
  talents: "재능은 한 항목에 1~20자씩 10개까지 적어 주세요.",
  keywords: "관심 키워드는 한 항목에 1~20자씩 10개까지 적어 주세요.",
};

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  // Next may use its internal hostname for request.url behind a proxy.
  const host = request.headers.get("host");
  const protocol = new URL(request.url).protocol;
  if (origin && (!host || origin !== `${protocol}//${host}`)) {
    return failure(403, "FORBIDDEN", "위모 페이지에서 다시 시도해 주세요.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }

  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return failure(400, "BAD_REQUEST", "입력 형식을 확인해 주세요.");
  }
  const result = onboarding.safeParse(input);
  if (!result.success) {
    const field = result.error.issues[0].path[0] as keyof typeof messages | undefined;
    return failure(422, "INVALID_FIELD", field ? messages[field] : "입력 항목을 확인해 주세요.", field);
  }
  return profileResponse(result.data);
}
