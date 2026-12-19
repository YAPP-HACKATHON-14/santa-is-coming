import "server-only";

import { z } from "zod";
import { ledgerKinds } from "@/lib/api/account-activity";
import { isLocalPodPreview } from "@/lib/local-preview";
import { failure, isSameOrigin, privateHeaders } from "./profile";
import { createPublicDbClient } from "./server";
import { profileSession } from "./session";

const id = z.uuid().toLowerCase();
const profileId = z.string().regex(/^[uo]_/).refine(value => id.safeParse(value.slice(2)).success).toLowerCase();
const instant = z.iso.datetime({ offset: true });
const historyQuery = z.strictObject({
  type: z.enum(ledgerKinds).optional(),
  cursor: id.optional(),
  limit: z.string().regex(/^[1-9]\d?$/).transform(Number).pipe(z.number().max(50)).default(20),
});

// Each projection is an allowlist. A new column in the ledger or a membership
// record must never become part of a public activity or review by accident.
const history = z.object({
  data: z.array(z.object({
    id, type: z.enum(ledgerKinds), amount: z.int().positive(),
    balanceDelta: z.int(), balanceAfter: z.int().nonnegative(), createdAt: instant,
    podId: id.nullable(), depositId: id.nullable(), donationId: id.nullable(),
  })),
  nextCursor: id.nullable(),
});
const cancelled = z.object({
  data: z.object({
    applicationId: id, status: z.literal("CANCELLED"), hasApplied: z.literal(false),
    pointBalance: z.int().nonnegative(),
    deposit: z.object({
      id, podId: id, amount: z.int().positive(), role: z.literal("PARTICIPANT"), status: z.literal("RETURNED"),
    }),
  }),
});
const person = z.object({ id: profileId, nickname: z.string(), profileImageUrl: z.string().nullable() });
const pods = z.array(z.object({ id, title: z.string(), startsAt: instant }));
const profile = z.object({
  data: person.extend({
    organizerType: z.enum(["INDIVIDUAL", "ORGANIZATION"]), bio: z.string(), talents: z.array(z.string()),
    activePods: pods, completedPods: pods,
    receivedReviews: z.array(z.object({
      id, podId: id, targetProfileId: profileId, author: person, body: z.string(), createdAt: instant,
    })),
  }).transform(card => {
    // Keep named QA runs out of the demo profile, including their test reviews.
    // The participant's private application, ledger and proof remain available.
    const demoIds = new Set([...card.activePods, ...card.completedPods]
      .filter(pod => /^\[QA\d*\]\s/.test(pod.title)).map(pod => pod.id));
    return {
      ...card,
      activePods: card.activePods.filter(pod => !demoIds.has(pod.id)),
      completedPods: card.completedPods.filter(pod => !demoIds.has(pod.id)),
      receivedReviews: card.receivedReviews.filter(review => !demoIds.has(review.podId)),
    };
  }),
});

const failures = new Map<string, [number, string]>([
  ["UNAUTHENTICATED", [401, "로그인 정보를 확인할 수 없어요. 다시 접속해 주세요."]],
  ["FORBIDDEN", [403, "이 요청을 처리할 권한이 없어요."]],
  ["PROFILE_INCOMPLETE", [404, "동네를 먼저 선택해 주세요."]],
  ["NOT_FOUND", [404, "신청 내역이나 프로필을 찾을 수 없어요."]],
  ["CANCELLATION_CLOSED", [409, "모집이 마감되어 신청을 취소할 수 없어요."]],
  ["INVALID_STATE", [409, "이미 취소했거나 상태가 바뀐 신청이에요. 최신 내역을 확인해 주세요."]],
  ["IN_PROGRESS", [409, "처리 중이에요. 잠시 후 같은 요청으로 다시 시도해 주세요."]],
  ["INVALID_FIELD", [422, "입력 항목을 확인해 주세요."]],
  ["RATE_LIMITED", [429, "요청이 많아요. 잠시 후 다시 시도해 주세요."]],
]);

const unavailable = () => failure(503, "UNAVAILABLE", "잠시 후 같은 요청으로 다시 시도해 주세요.");
function reject(code: string) {
  const detail = failures.get(code);
  return detail ? failure(detail[0], code, detail[1]) : unavailable();
}

const rpcFailure = z.object({ error: z.object({ code: z.string() }) });
function response(schema: z.ZodType, result: { data: unknown; error: unknown }) {
  if (result.error) return unavailable();
  const failed = rpcFailure.safeParse(result.data);
  if (failed.success) return reject(failed.data.error.code);
  const parsed = schema.safeParse(result.data);
  if (!parsed.success) return unavailable();
  return Response.json(parsed.data, { headers: privateHeaders });
}

export async function publicProfile(request: Request, rawId: string) {
  if (new URL(request.url).searchParams.size) return reject("INVALID_FIELD");
  const target = profileId.safeParse(rawId);
  if (!target.success) return reject("NOT_FOUND");
  try {
    if (await isLocalPodPreview()) return unavailable();
    // Same public projection for every visitor. No cookies, account creation or user ID lookup.
    return response(profile, await createPublicDbClient()
      .rpc("public_profile", { p_profile_id: target.data }).abortSignal(AbortSignal.timeout(6000)));
  } catch {
    return unavailable();
  }
}

type Cancellation = { podId: string; applicationId: string };

export async function accountActivity(request: Request, cancellation?: Cancellation) {
  if (!isSameOrigin(request)) return reject("FORBIDDEN");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return reject("UNAUTHENTICATED");
    if (session.failure === 429) return reject("RATE_LIMITED");
    if (session.failure) return unavailable();

    const query = new URL(request.url).searchParams;
    if (!cancellation) {
      const parsed = historyQuery.safeParse(Object.fromEntries(query));
      if (!parsed.success || new Set(query.keys()).size !== query.size) return reject("INVALID_FIELD");
      const { type, cursor, limit } = parsed.data;
      return response(history, await session.db.rpc("account_history", {
        p_type: type, p_cursor: cursor, p_limit: limit,
      }).abortSignal(AbortSignal.timeout(6000)));
    }

    const podId = id.safeParse(cancellation.podId);
    const applicationId = id.safeParse(cancellation.applicationId);
    if (!podId.success || !applicationId.success) return reject("NOT_FOUND");
    const key = request.headers.get("idempotency-key") ?? "";
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
      return failure(422, "INVALID_FIELD", "요청 키를 확인해 주세요.", "Idempotency-Key");
    }
    if (query.size) return reject("INVALID_FIELD");
    const reader = request.body?.getReader();
    if (reader && !(await reader.read()).done) {
      void reader.cancel().catch(() => {});
      return reject("INVALID_FIELD");
    }
    return response(cancelled, await session.db.rpc("cancel_application", {
      p_pod_id: podId.data, p_application_id: applicationId.data, p_key: key,
    }).abortSignal(AbortSignal.timeout(6000)));
  } catch {
    return unavailable();
  }
}
