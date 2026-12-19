import "server-only";

import { z } from "zod";
import { podStates } from "@/lib/api/pods";
import { createdResult, managedResult, parseCreation, podCard } from "./pod-creation";
import type { Json } from "./database.types";
import { failure, isSameOrigin, privateHeaders } from "./profile";
import { profileSession } from "./session";

const page = z.strictObject({
  limit: z.string().regex(/^[1-9]\d?$/).transform(Number).pipe(z.number().max(50)).default(20),
  cursor: z.uuid().toLowerCase().optional(),
});

const bodySchemas = {
  identity: z.strictObject({
    name: z.string().trim().min(1).refine((value) => [...value].length <= 20 && !/[\p{Cc}\p{Cs}]/u.test(value)),
    // In Korea the birthday must have ended before today. SQL checks again.
    birthDate: z.iso.date().refine((date) =>
      !date.startsWith("0000") && Date.parse(date + "T00:00:00+09:00") + 86_400_000 <= Date.now()),
  }),
  charge: z.strictObject({ amountWon: z.int().positive().max(1_000_000) }),
  refund: z.strictObject({ points: z.int32().positive() }),
};

const fieldMessages = {
  name: "가상 이름을 1~20자로 입력해 주세요.",
  birthDate: "오늘보다 이전의 생년월일을 입력해 주세요.",
  amountWon: "충전액은 1원부터 1,000,000원까지 정수로 입력해 주세요.",
  points: "환불할 포인트를 양의 정수로 입력해 주세요.",
};

// Only expose the documented fields of each result, including nested private history.
const points = z.int().nonnegative();
const results = {
  create: createdResult,
  managed: managedResult,
  wallet: z.object({ data: z.object({
    pointBalance: points, heldPoints: points, pointsPerWon: points,
    participantDepositPoints: points, creatorDepositPoints: points,
  }) }),
  applications: z.object({
    data: z.array(z.object({
      applicationId: z.uuid(), createdAt: z.string(), canCancel: z.boolean(),
      status: z.enum(["APPLIED", "CANCELLED"]),
      pod: podCard,
      deposit: z.object({
        id: z.uuid(), podId: z.uuid(), role: z.literal("PARTICIPANT"), amount: points,
        status: z.enum(["HELD", "RETURNABLE", "RETURNED", "DONATED", "FORFEITED"]),
      }),
    })),
    nextCursor: z.uuid().nullable(),
  }),
  identity: z.object({ data: z.object({ identityVerified: z.literal(true) }) }),
  charge: z.object({ data: z.object({ ledgerId: z.uuid(), creditedPoints: points, pointBalance: points }) }),
  refund: z.object({ data: z.object({
    requestId: z.uuid(), status: z.literal("REQUESTED"), points, createdAt: z.string(),
  }) }),
  apply: z.object({ data: z.object({
    id: z.uuid(), applicationId: z.uuid(), depositId: z.uuid(), hasApplied: z.literal(true),
    applicantCount: z.int(), remainingSeats: z.int().nullable(), pointBalance: points,
  }) }),
};
type Action = keyof typeof results;

const errors = new Map<string, [number, string]>([
  ["UNAUTHENTICATED", [401, "로그인 정보를 확인할 수 없어요. 다시 접속해 주세요."]],
  ["FORBIDDEN", [403, "이 요청을 처리할 권한이 없어요."]],
  ["ORG_NOT_APPROVED", [403, "승인된 기관 담당자만 기관팟을 만들 수 있어요."]],
  ["DEADLINE_PASSED", [409, "봉사 시작 5일 전에 모집이 마감돼요. 더 늦은 날짜를 선택해 주세요."]],
  ["AGE_RESTRICTED", [403, "이 봉사팟의 연령 조건에 맞지 않아요."]],
  ["PROFILE_INCOMPLETE", [404, "동네를 먼저 선택해 주세요."]],
  ["NOT_FOUND", [404, "봉사팟을 찾을 수 없어요."]],
  ["INVALID_FIELD", [422, "입력 항목을 확인해 주세요."]],
  ["INVALID_STATE", [409, "상태가 바뀌었어요. 새로고침 후 다시 시도해 주세요."]],
  ["ALREADY_VERIFIED", [409, "이미 모의 본인인증을 마쳤어요."]],
  ["NEEDS_VERIFICATION", [409, "모의 본인인증을 먼저 완료해 주세요."]],
  ["INSUFFICIENT_POINTS", [409, "사용 가능한 포인트가 부족해요."]],
  ["ALREADY_APPLIED", [409, "이미 신청한 봉사팟이에요."]],
  ["POD_FULL", [409, "남은 자리가 없어요. 다른 봉사팟을 찾아보세요."]],
  ["POD_CLOSED", [409, "모집이 끝난 봉사팟이에요."]],
  ["KEY_REUSED", [409, "다른 요청에 사용한 키예요. 새 요청으로 보내 주세요."]],
  ["IN_PROGRESS", [409, "처리 중이에요. 잠시 후 같은 요청으로 다시 시도해 주세요."]],
  ["RATE_LIMITED", [429, "요청이 많아요. 잠시 후 다시 시도해 주세요."]],
]);

const unavailable = () => failure(503, "UNAVAILABLE", "잠시 후 같은 요청으로 다시 시도해 주세요.");
const rpcError = z.object({ error: z.object({ code: z.string(), shortfallPoints: points.optional() }) });

function rejected(code: string, shortfallPoints?: number) {
  const detail = errors.get(code);
  if (!detail) return unavailable();
  const [status, message] = detail;
  if (code === "INSUFFICIENT_POINTS" && shortfallPoints !== undefined) {
    return Response.json({ error: { code, message, shortfallPoints } }, { status, headers: privateHeaders });
  }
  return failure(status, code, message);
}

async function parseInput(request: Request, action: Action, podId?: string): Promise<Json | Response> {
  const query = new URL(request.url).searchParams;
  if (action === "applications" || action === "managed") {
    const schema = action === "managed" ? page.extend({ status: z.enum(podStates).optional() }) : page;
    const parsed = schema.safeParse(Object.fromEntries(query));
    if (!parsed.success || new Set(query.keys()).size !== query.size) return rejected("INVALID_FIELD");
    return parsed.data;
  }
  if (query.size) return rejected("INVALID_FIELD");
  if (action === "wallet") return {};
  if (action === "apply") {
    const id = z.uuid().toLowerCase().safeParse(podId);
    if (!id.success) return rejected("NOT_FOUND");
    if ((await request.arrayBuffer()).byteLength) return rejected("INVALID_FIELD");
    return { podId: id.data };
  }

  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }
  if (action === "create") return parseCreation(request);
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return failure(400, "BAD_REQUEST", "입력 형식을 확인해 주세요.");
  }
  const parsed = bodySchemas[action].safeParse(raw);
  if (parsed.success) return parsed.data;
  const field = parsed.error.issues[0].path[0] as keyof typeof fieldMessages | undefined;
  if (field) return failure(422, "INVALID_FIELD", fieldMessages[field], field);
  return rejected("INVALID_FIELD");
}

export async function participation(request: Request, action: Action, podId?: string) {
  if (!isSameOrigin(request)) return rejected("FORBIDDEN");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return rejected("UNAUTHENTICATED");
    if (session.failure === 429) return rejected("RATE_LIMITED");
    if (session.failure) return unavailable();

    const read = action === "wallet" || action === "applications" || action === "managed";
    const key = read ? undefined : request.headers.get("idempotency-key") ?? "";
    if (!read && !/^[A-Za-z0-9._:-]{1,128}$/.test(key ?? "")) {
      return failure(422, "INVALID_FIELD", "요청 키를 확인해 주세요.", "Idempotency-Key");
    }
    const input = await parseInput(request, action, podId);
    if (input instanceof Response) return input;
    const rpc = action === "create"
      ? session.db.rpc("create_pod", { p_input: input, p_key: key ?? "" })
      : action === "managed"
        ? session.db.rpc("managed_pods", { p_query: input })
        : session.db.rpc("participation", { p_action: action, p_key: key, p_input: input });
    const { data, error } = await rpc.abortSignal(AbortSignal.timeout(6000));
    if (error) return unavailable();

    const failed = rpcError.safeParse(data);
    if (failed.success) return rejected(failed.data.error.code, failed.data.error.shortfallPoints);
    const result = results[action].safeParse(data);
    if (!result.success) return unavailable();
    const status = read || action === "identity" ? 200 : 201;
    return Response.json(result.data, { status, headers: privateHeaders });
  } catch {
    return unavailable();
  }
}
