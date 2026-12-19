import "server-only";

import { z } from "zod";
import { hasSensitiveText, readPodJson } from "@/lib/pod-input";
import { failure, privateHeaders } from "@/lib/supabase/profile";
import { format, instructions } from "./pod-prompt";

const textField = (max: number) => z.string().trim().min(1)
  .refine(value => [...value].length <= max && !/[\p{Cc}\p{Cs}]/u.test(value.replace(/[\n\r\t]/g, "")));

const draftInput = z.strictObject({
  organizerType: z.enum(["INDIVIDUAL", "ORGANIZATION"]).default("INDIVIDUAL"),
  brief: textField(500),
  minParticipants: z.int().min(1).max(1000).optional(),
  targetInfo: textField(500).optional(),
  safetyNotice: textField(1000).optional(),
});

type Input = z.infer<typeof draftInput>;

export async function parseDraft(request: Request): Promise<Input | Response> {
  if (new URL(request.url).searchParams.size) {
    return failure(422, "INVALID_FIELD", "입력 항목을 확인해 주세요.");
  }
  if (request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
    return failure(400, "BAD_REQUEST", "JSON으로 보내 주세요.");
  }

  const input = await readPodJson(request, 16_384);
  if (input instanceof Response) return input;

  const result = draftInput.safeParse(input);
  if (!result.success) {
    const field = result.error.issues[0].path[0];
    return failure(422, "INVALID_FIELD", "초안에 사용할 입력을 확인해 주세요.",
      typeof field === "string" ? field : undefined);
  }
  const data = result.data;
  if (data.organizerType === "INDIVIDUAL" && (data.targetInfo || data.safetyNotice)) {
    return failure(422, "INVALID_FIELD", "대상과 안전 안내는 기관팟에서만 입력할 수 있어요.");
  }
  for (const field of ["brief", "targetInfo", "safetyNotice"] as const) {
    if (hasSensitiveText(data[field] ?? "")) {
      return failure(422, "INVALID_FIELD", "이름, 연락처, 상세 주소나 링크를 빼고 다시 시도해 주세요.", field);
    }
  }
  return data;
}

// The REST endpoint may include reasoning items before the assistant message.
const completion = z.object({
  status: z.literal("completed"),
  output: z.array(z.object({
    type: z.string(),
    content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional(),
  })),
});

const safeText = (max: number) => textField(max).refine(value => !hasSensitiveText(value));
const draft = z.discriminatedUnion("status", [
  z.strictObject({
    status: z.literal("DRAFT"),
    title: safeText(30).refine(value => !/[\r\n\t]/.test(value)),
    description: safeText(2000),
    question: z.literal(""),
  }),
  z.strictObject({
    status: z.literal("NEEDS_INPUT"),
    title: z.literal(""),
    description: z.literal(""),
    question: safeText(300),
  }),
]);

const invalid = () => failure(502, "DRAFT_INVALID", "초안을 확인하지 못했어요. 다시 만들거나 직접 작성해 주세요.");
const unavailable = () => failure(503, "AI_UNAVAILABLE", "AI에 연결할 수 없어요. 잠시 후 다시 시도하거나 직접 작성해 주세요.");

function parseCompletion(raw: unknown) {
  const response = completion.safeParse(raw);
  if (!response.success) return invalid();
  const parts = response.data.output.filter(item => item.type === "message").flatMap(item => item.content ?? []);
  if (parts.some(part => part.type === "refusal")) {
    return failure(422, "DRAFT_REFUSED", "이 내용으로는 초안을 만들 수 없어요. 다른 활동을 적어 주세요.");
  }
  if (parts.length !== 1 || parts[0].type !== "output_text" || !parts[0].text) return invalid();
  const { status, title, description, question } = draft.parse(JSON.parse(parts[0].text));
  if (status === "NEEDS_INPUT") return failure(422, "NEEDS_INPUT", question, "brief");
  return Response.json({ data: { title, description } }, { headers: privateHeaders });
}

// Best-effort budget per warm instance. Retain no prompts or model output.
const recent = new Map<string, number[]>();
const pending = new Set<string>();

export async function generateDraft(input: Input, userId: string, signal: AbortSignal) {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return unavailable();

  const now = Date.now();
  let total = 0;
  for (const [id, times] of recent) {
    const active = times.filter(time => time > now - 60_000);
    if (active.length) recent.set(id, active);
    else recent.delete(id);
    total += active.length;
  }
  const times = recent.get(userId) ?? [];
  if (pending.has(userId) || times.length >= 8 || total >= 60) {
    return failure(429, "RATE_LIMITED", "초안 요청이 많아요. 잠시 후 다시 시도해 주세요.");
  }
  pending.add(userId);
  recent.set(userId, [...times, now]);
  const timeout = AbortSignal.timeout(12_000);
  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt-6-luna", instructions, input: JSON.stringify(input),
        reasoning: { effort: "none" }, store: false, service_tier: "default",
        max_output_tokens: 600, text: { format },
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, timeout]),
    });
    if (!response.ok) return unavailable();
    return parseCompletion(await response.json());
  } catch (error) {
    if (timeout.aborted) return failure(504, "AI_TIMEOUT", "초안 생성이 지연되고 있어요. 다시 시도해 주세요.");
    if (error instanceof SyntaxError || error instanceof z.ZodError) return invalid();
    return unavailable();
  } finally {
    pending.delete(userId);
  }
}
