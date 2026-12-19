import "server-only";

import { z } from "zod";
import { renderProof } from "@/lib/donation-proof";
import { readPodJson } from "@/lib/pod-input";
import type { Json } from "./database.types";
import { failure, isSameOrigin, privateHeaders } from "./profile";
import { profileSession } from "./session";

const id = z.uuid().toLowerCase();
const quantity = z.int().min(1).max(99);
const selection = z.strictObject({ itemId: id, quantity });
const quoteInput = z.strictObject({
  items: z.array(selection).min(1).max(50)
    .refine((items) => new Set(items.map(item => item.itemId)).size === items.length),
});
const donationInput = z.strictObject({ quoteId: id });

// Strip internal columns from settlement and proof responses at every level.
const points = z.int().nonnegative();
const instant = z.iso.datetime({ offset: true });
const deposit = z.object({
  id, podId: id, role: z.enum(["PARTICIPANT", "CREATOR"]), amount: points,
  status: z.enum(["HELD", "RETURNABLE", "RETURNED", "DONATED", "FORFEITED"]),
});
const paidItem = z.object({ itemId: id, quantity, unitPoints: points });
const totals = { itemTotal: points, deliveryFee: points, totalPoints: points };
const settled = z.object({ deposit, pointBalance: points, ledgerId: id });
const donation = z.object({
  id, podId: id, organizationName: z.string(), status: z.enum(["PAID", "CANCELLED"]),
  items: z.array(paidItem.extend({ name: z.string() })), ...totals, createdAt: instant,
  proofs: z.array(z.object({
    id, type: z.enum(["RECEIPT", "DELIVERY_CONFIRMATION", "CERTIFICATE", "TAX_RECEIPT"]),
    status: z.enum(["PENDING", "READY"]), fileName: z.string().regex(/^[a-z_]+\.svg$/).nullable(),
  })),
});
const responses = {
  detail: z.object({
    podTitle: z.string(), organizationName: z.string().nullable(), deposit, pointBalance: points,
    canReview: z.boolean(), canReturn: z.boolean(), canDonate: z.boolean(), donationId: id.nullable(),
    wishlist: z.array(z.object({
      id, name: z.string(), pricePoints: points, imageUrl: z.string().nullable(),
    })),
  }),
  return: settled,
  quote: z.object({
    quoteId: id, items: z.array(paidItem), ...totals, depositPoints: points,
    differencePoints: z.int(), expiresAt: instant,
  }),
  donate: settled.extend({ donationId: id, status: z.literal("PAID") }),
  donation,
};
type Action = keyof typeof responses | "proof";

const failures = new Map<string, [number, string]>([
  ["UNAUTHENTICATED", [401, "로그인 정보를 확인할 수 없어요. 다시 접속해 주세요."]],
  ["FORBIDDEN", [403, "이 요청을 처리할 권한이 없어요."]],
  ["DONATION_DISABLED", [403, "이 보증금으로는 물품을 기부할 수 없어요."]],
  ["PROFILE_INCOMPLETE", [404, "동네를 먼저 선택해 주세요."]],
  ["NOT_FOUND", [404, "보증금이나 기부 내역을 찾을 수 없어요."]],
  ["NOT_RETURNABLE", [409, "지금은 이 보증금을 돌려받을 수 없어요."]],
  ["ALREADY_SETTLED", [409, "이미 정산된 보증금이에요. 최신 내역을 확인해 주세요."]],
  ["QUOTE_CHANGED", [409, "견적이 만료되었거나 달라졌어요. 물품과 금액을 다시 확인해 주세요."]],
  ["INSUFFICIENT_POINTS", [409, "사용 가능한 포인트가 부족해요."]],
  ["PROOF_NOT_READY", [409, "증빙을 준비하고 있어요. 잠시 후 다시 확인해 주세요."]],
  ["INVALID_STATE", [409, "처리 상태가 바뀌었어요. 최신 내역을 확인해 주세요."]],
  ["IN_PROGRESS", [409, "처리 중이에요. 잠시 후 같은 요청으로 다시 시도해 주세요."]],
  ["KEY_REUSED", [409, "다른 요청에 사용한 키예요. 새 요청으로 보내 주세요."]],
  ["INVALID_FIELD", [422, "입력 항목을 확인해 주세요."]],
  ["INVALID_ITEM", [422, "물품을 중복 없이 선택하고 수량을 1~99개로 입력해 주세요."]],
  ["RATE_LIMITED", [429, "요청이 많아요. 잠시 후 다시 시도해 주세요."]],
]);

const unavailable = () => failure(503, "UNAVAILABLE", "잠시 후 같은 요청으로 다시 시도해 주세요.");
const rpcError = z.object({ error: z.object({ code: z.string(), shortfallPoints: points.optional() }) });

function reject(code: string, shortfallPoints?: number) {
  const detail = failures.get(code);
  if (!detail) return unavailable();
  const [status, message] = detail;
  if (code === "INSUFFICIENT_POINTS" && shortfallPoints !== undefined) {
    return Response.json({ error: { code, message, shortfallPoints } }, { status, headers: privateHeaders });
  }
  return failure(status, code, message);
}

async function parseInput(request: Request, action: Action): Promise<Json | Response> {
  if (action === "return") {
    // The path and session identify the full deposit. Never accept an amount.
    const reader = request.body?.getReader();
    if (reader && !(await reader.read()).done) {
      void reader.cancel().catch(() => {});
      return reject("INVALID_FIELD");
    }
  }
  if (action !== "quote" && action !== "donate") return {};
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }
  const raw = await readPodJson(request, 8192);
  if (raw instanceof Response) return raw;
  const parsed = (action === "quote" ? quoteInput : donationInput).safeParse(raw);
  if (parsed.success) return parsed.data;
  return reject(action === "quote" ? "INVALID_ITEM" : "INVALID_FIELD");
}

export async function settlement(request: Request, action: Action, resourceId: string, proofId?: string) {
  if (!isSameOrigin(request)) return reject("FORBIDDEN");
  try {
    const session = await profileSession(false);
    if (session.failure === 401) return reject("UNAUTHENTICATED");
    if (session.failure === 429) return reject("RATE_LIMITED");
    if (session.failure) return unavailable();

    const target = id.safeParse(resourceId);
    if (!target.success) return reject("NOT_FOUND");
    const query = new URL(request.url).searchParams;
    const download = query.get("download");
    if (query.size && (action !== "proof" || query.size !== 1 || (download !== "true" && download !== "false"))) {
      return reject("INVALID_FIELD");
    }

    let key: string | undefined;
    if (action === "return" || action === "donate") {
      key = request.headers.get("idempotency-key") ?? "";
      if (!/^[A-Za-z0-9._:-]{1,128}$/.test(key)) {
        return failure(422, "INVALID_FIELD", "요청 키를 확인해 주세요.", "Idempotency-Key");
      }
    }
    const proof = action === "proof" ? id.safeParse(proofId) : null;
    if (proof && !proof.success) return reject("NOT_FOUND");
    const input = proof ? { proofId: proof.data } : await parseInput(request, action);
    if (input instanceof Response) return input;

    const { data, error } = await session.db.rpc("settlement", {
      p_action: action, p_id: target.data, p_input: input, p_key: key,
    }).abortSignal(AbortSignal.timeout(6000));
    if (error) return unavailable();
    const failed = rpcError.safeParse(data);
    if (failed.success) return reject(failed.data.error.code, failed.data.error.shortfallPoints);

    if (action === "proof") {
      const parsed = z.object({ data: donation }).safeParse(data);
      if (!parsed.success) return unavailable();
      const detail = parsed.data.data;
      const file = detail.proofs.find(item => item.id === proof?.data);
      if (detail.id !== target.data || detail.status !== "PAID" || !file) return reject("NOT_FOUND");
      if (file.status !== "READY" || !file.fileName) return reject("PROOF_NOT_READY");
      return renderProof(detail, file, download === "true");
    }
    const result = z.object({ data: responses[action] }).safeParse(data);
    if (!result.success) return unavailable();
    return Response.json(result.data, { status: action === "donate" ? 201 : 200, headers: privateHeaders });
  } catch {
    return unavailable();
  }
}
