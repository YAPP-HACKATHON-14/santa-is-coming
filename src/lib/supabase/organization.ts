import "server-only";

import { z } from "zod";
import { readPodJson } from "@/lib/pod-input";
import type { Json } from "./database.types";
import { failure, isSameOrigin, privateHeaders } from "./profile";
import { profileSession } from "./session";

const id = z.uuid().toLowerCase();
const page = z.strictObject({
  limit: z.string().regex(/^[1-9]\d?$/).transform(Number).pipe(z.number().max(50)).default(20),
  cursor: id.optional(),
});
const text = (max: number) => z.string().trim().regex(/^[^\p{Cc}\p{Cs}]+$/u)
  .refine(value => [...value].length <= max);
const organization = {
  name: text(80), email: z.string().trim().max(254).pipe(z.email()),
  neighborhood: text(40), address: text(200),
};
const inputs = {
  request: z.strictObject(organization),
  verify: z.strictObject({ requestId: id, code: z.string().regex(/^\d{6}$/) }),
  save_wishlist: z.strictObject({
    itemIds: z.array(id).max(50).refine(ids => new Set(ids).size === ids.length),
    version: z.int32().positive(),
  }),
};

// Only the applicant and operators may receive the contact details.
const verified = z.object({ ...organization, requestId: id, orgStatus: z.literal("EMAIL_VERIFIED") });
const wishlist = z.object({
  data: z.object({
    version: z.int().positive(),
    items: z.array(z.object({
      id, name: z.string(), pricePoints: z.int().nonnegative(),
      imageUrl: z.string().nullable(), selected: z.boolean(),
    })),
  }),
});
const approval = z.object({ data: z.object({
  organizationId: z.string().startsWith("o_"), orgStatus: z.literal("APPROVED"),
}) });
const results = {
  request: z.object({ data: z.object({ requestId: id, expiresAt: z.iso.datetime({ offset: true }) }) }),
  verify: z.object({ data: verified }),
  pending: z.object({ data: z.array(verified), nextCursor: id.nullable() }),
  approve: approval,
  demo_approval: approval,
  wishlist,
  save_wishlist: wishlist,
};
type Action = keyof typeof results;

const messages = new Map<string, [number, string]>([
  ["UNAUTHENTICATED", [401, "동네 설정 후 이용해 주세요."]],
  ["FORBIDDEN", [403, "이 요청을 처리할 권한이 없어요."]],
  ["ORG_NOT_APPROVED", [403, "승인된 기관 담당자만 위시리스트를 관리할 수 있어요."]],
  ["PROFILE_INCOMPLETE", [404, "동네를 먼저 선택해 주세요."]],
  ["NOT_FOUND", [404, "기관 신청을 찾을 수 없어요."]],
  ["EMAIL_NOT_VERIFIED", [409, "이메일 확인을 마친 신청만 승인할 수 있어요."]],
  ["ALREADY_VERIFIED", [409, "이미 이메일 확인을 마쳤어요. 승인 상태를 확인해 주세요."]],
  ["ALREADY_APPROVED", [409, "이미 승인된 신청이에요. 최신 정보를 확인해 주세요."]],
  ["CODE_EXPIRED", [409, "인증 번호가 만료됐어요. 새 번호를 요청해 주세요."]],
  ["STALE_VERSION", [409, "위시리스트가 변경됐어요. 최신 목록을 불러와 다시 선택해 주세요."]],
  ["KEY_REUSED", [409, "다른 요청에 사용한 키예요. 다시 시도해 주세요."]],
  ["IN_PROGRESS", [409, "처리 중이에요. 잠시 후 다시 시도해 주세요."]],
  ["INVALID_FIELD", [422, "입력 내용을 확인해 주세요."]],
  ["INVALID_ITEM", [422, "목록에 있는 물품을 중복 없이 선택해 주세요."]],
  ["INVALID_CODE", [422, "인증 번호가 맞지 않아요. 숫자 6자리를 확인해 주세요."]],
  ["RATE_LIMITED", [429, "요청이 많아요. 잠시 후 다시 시도해 주세요."]],
]);
const unavailable = () => failure(503, "UNAVAILABLE", "잠시 후 같은 요청으로 다시 시도해 주세요.");
const rpcError = z.object({ error: z.object({ code: z.string() }) });

function reject(code: string) {
  const info = messages.get(code);
  return info ? failure(info[0], code, info[1]) : unavailable();
}

async function parseInput(request: Request, action: Action, requestId?: string): Promise<Json | Response> {
  const query = new URL(request.url).searchParams;
  if (action === "pending") {
    const parsed = page.safeParse(Object.fromEntries(query));
    if (!parsed.success || new Set(query.keys()).size !== query.size) return reject("INVALID_FIELD");
    return parsed.data;
  }
  if (query.size) return reject("INVALID_FIELD");
  if (action === "wishlist") return {};
  if (action === "approve" || action === "demo_approval") {
    const reader = request.body?.getReader();
    if (reader && !(await reader.read()).done) {
      void reader.cancel().catch(() => {});
      return reject("INVALID_FIELD");
    }
    if (action === "demo_approval") return {};
    const parsed = id.safeParse(requestId);
    return parsed.success ? { requestId: parsed.data } : reject("NOT_FOUND");
  }

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }
  const body = await readPodJson(request, 8192);
  if (body instanceof Response) return body;
  const parsed = inputs[action].safeParse(body);
  if (parsed.success) return parsed.data;
  const field = parsed.error.issues[0]?.path[0];
  if (field === "itemIds") return reject("INVALID_ITEM");
  if (field === "code") return reject("INVALID_CODE");
  if (field === "email") return failure(422, "INVALID_FIELD", "이메일 주소를 확인해 주세요.", field);
  return reject("INVALID_FIELD");
}

export async function organizationAction(request: Request, action: Action, requestId?: string) {
  if (!isSameOrigin(request)) return reject("FORBIDDEN");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return reject("UNAUTHENTICATED");
    if (session.failure === 429) return reject("RATE_LIMITED");
    if (session.failure) return unavailable();

    let key: string | undefined;
    if (action !== "pending" && action !== "wishlist") {
      key = request.headers.get("idempotency-key") ?? "";
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
        return failure(422, "INVALID_FIELD", "요청 키를 확인해 주세요.", "Idempotency-Key");
      }
    }
    const input = await parseInput(request, action, requestId);
    if (input instanceof Response) return input;

    // The RPC checks the current operator flag or active membership before each action.
    const rpc = action === "demo_approval"
      ? session.db.rpc("approve_demo_organization")
      : session.db.rpc("organization_action", { p_action: action, p_payload: input, p_key: key });
    const { data, error } = await rpc.abortSignal(AbortSignal.timeout(6000));
    if (error) return unavailable();
    const failed = rpcError.safeParse(data);
    if (failed.success) return reject(failed.data.error.code);
    const parsed = results[action].safeParse(data);
    if (!parsed.success) return unavailable();
    return Response.json(parsed.data, { headers: privateHeaders, status: action === "request" ? 202 : 200 });
  } catch {
    return unavailable();
  }
}
