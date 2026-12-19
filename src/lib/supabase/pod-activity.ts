import "server-only";

import { z } from "zod";
import { readPodJson } from "@/lib/pod-input";
import { failure, isSameOrigin, privateHeaders } from "./profile";
import { profileSession } from "./session";
import type { Json } from "./database.types";

const id = z.uuid().toLowerCase();
const version = z.int32().positive();
const presence = z.enum(["ATTENDED", "ABSENT"]);
const entry = z.strictObject({ applicationId: id, status: presence });
const submission = z.strictObject({ version, entries: z.array(entry).min(1) });
const correction = z.strictObject({ version, status: presence });
const reviewInput = z.strictObject({
  body: z.string().trim().min(1).refine((value) =>
    [...value].length <= 500 && !/[\p{Cc}\p{Cs}]/u.test(value.replace(/[\t\n\r]/g, ""))),
});

// Keep the public member card, personal result and manager sheet separate.
// z.object strips fields that are not explicitly exposed in this response.
const instant = z.iso.datetime({ offset: true });
const person = z.object({
  id: z.string().startsWith("u_").refine(value => id.safeParse(value.slice(2)).success),
  nickname: z.string(),
  profileImageUrl: z.string().nullable(),
});
const review = z.object({
  id, podId: id, author: person, body: z.string(), createdAt: instant,
  targetProfileId: z.string().regex(/^[uo]_/).refine(value => id.safeParse(value.slice(2)).success),
});
const attendance = z.object({
  status: z.enum(["PENDING", "ATTENDED", "ABSENT"]), auto: z.boolean(), confirmedAt: instant.nullable(),
});
const sheet = z.object({
  version, dueAt: instant, submittedAt: instant.nullable(),
  entries: z.array(attendance.extend({ applicationId: id, nickname: z.string() })),
});
const responses = {
  room: z.object({ podId: id, startsAt: instant, place: z.string(), members: z.array(person) }),
  mine: attendance.extend({ depositId: id, review: review.nullable() }),
  sheet, submit: sheet, correct: sheet, review,
};
type Action = keyof typeof responses;
type Params = { podId: string; applicationId?: string };

const failures = new Map<string, [number, string]>([
  ["UNAUTHENTICATED", [401, "로그인 정보를 확인할 수 없어요. 다시 접속해 주세요."]],
  ["FORBIDDEN", [403, "이 봉사팟에서 요청한 작업을 할 권한이 없어요."]],
  ["NOT_ATTENDED", [403, "참석이 확인된 뒤에 후기를 남길 수 있어요."]],
  ["NOT_FOUND", [404, "봉사팟이나 신청 내역을 찾을 수 없어요."]],
  ["PROFILE_INCOMPLETE", [404, "동네를 먼저 선택해 주세요."]],
  ["ROOM_CLOSED", [409, "모집이 성사된 뒤 봉사 당일까지 팟 방을 볼 수 있어요."]],
  ["ATTENDANCE_NOT_OPEN", [409, "봉사가 끝난 뒤에 출석을 확인할 수 있어요."]],
  ["STALE_VERSION", [409, "출석표가 변경됐어요. 최신 명단을 다시 확인해 주세요."]],
  ["SETTLEMENT_CONFLICT", [409, "이미 처리된 보증금 또는 후기가 있어 출석을 바꿀 수 없어요."]],
  ["ALREADY_REVIEWED", [409, "이미 이 봉사팟에 후기를 남겼어요."]],
  ["INVALID_STATE", [409, "봉사팟 상태가 바뀌었어요. 다시 확인해 주세요."]],
  ["IN_PROGRESS", [409, "처리 중이에요. 잠시 후 같은 요청으로 다시 시도해 주세요."]],
  ["KEY_REUSED", [409, "다른 요청에 사용한 키예요. 새 요청으로 보내 주세요."]],
  ["INVALID_FIELD", [422, "입력 항목을 확인해 주세요."]],
  ["INVALID_ROSTER", [422, "모든 참여자의 출석을 한 번씩만 표시해 주세요."]],
  ["RATE_LIMITED", [429, "요청이 많아요. 잠시 후 다시 시도해 주세요."]],
]);

const unavailable = () => failure(503, "UNAVAILABLE", "잠시 후 같은 요청으로 다시 시도해 주세요.");
const rpcError = z.object({ error: z.object({ code: z.string() }) });

function reject(code: string) {
  const detail = failures.get(code);
  return detail ? failure(detail[0], code, detail[1]) : unavailable();
}

async function parseWrite(request: Request, action: "submit" | "correct" | "review",
  applicationId?: string): Promise<Json | Response> {
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }
  const raw = await readPodJson(request, action === "submit" ? 1_048_576 : 8192);
  if (raw instanceof Response) return raw;
  if (action === "review") {
    const parsed = reviewInput.safeParse(raw);
    return parsed.success ? parsed.data : failure(422, "INVALID_FIELD", "후기를 1~500자로 입력해 주세요.", "body");
  }
  if (action === "correct") {
    // The target application comes only from the path, never from the body.
    const target = id.safeParse(applicationId);
    if (!target.success) return reject("NOT_FOUND");
    const parsed = correction.safeParse(raw);
    return parsed.success ? { ...parsed.data, applicationId: target.data } : reject("INVALID_FIELD");
  }
  const parsed = submission.safeParse(raw);
  if (!parsed.success) {
    return reject(parsed.error.issues[0].path[0] === "entries" ? "INVALID_ROSTER" : "INVALID_FIELD");
  }
  const { entries } = parsed.data;
  if (new Set(entries.map(row => row.applicationId)).size !== entries.length) return reject("INVALID_ROSTER");
  return parsed.data;
}

export async function podActivity(request: Request, action: Action, params: Params) {
  if (!isSameOrigin(request)) return reject("FORBIDDEN");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return reject("UNAUTHENTICATED");
    if (session.failure === 429) return reject("RATE_LIMITED");
    if (session.failure) return unavailable();

    const podId = id.safeParse(params.podId);
    if (!podId.success) return reject("NOT_FOUND");
    if (new URL(request.url).searchParams.size) return reject("INVALID_FIELD");

    let key: string | undefined;
    let input: Json = {};
    if (action === "submit" || action === "correct" || action === "review") {
      key = request.headers.get("idempotency-key") ?? "";
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
        return failure(422, "INVALID_FIELD", "요청 키를 확인해 주세요.", "Idempotency-Key");
      }
      const parsed = await parseWrite(request, action, params.applicationId);
      if (parsed instanceof Response) return parsed;
      input = parsed;
    }

    // A single RPC rechecks the caller's role against the locked pod before mutations or replay.
    const { data, error } = await session.db.rpc("pod_activity", {
      p_action: action, p_pod: podId.data, p_input: input, p_key: key,
    }).abortSignal(AbortSignal.timeout(6000));
    if (error) return unavailable();
    const failed = rpcError.safeParse(data);
    if (failed.success) return reject(failed.data.error.code);
    const result = z.object({ data: responses[action] }).safeParse(data);
    if (!result.success) return unavailable();
    return Response.json(result.data, { status: action === "review" ? 201 : 200, headers: privateHeaders });
  } catch {
    return unavailable();
  }
}
