import "server-only";

import { z } from "zod";
import { organizers, podStates } from "@/lib/api/pods";
import { hasSensitiveText, readPodJson } from "@/lib/pod-input";
import { failure } from "./profile";

function text(max: number, multiline = false) {
  return z.string().trim().min(1).refine((value) =>
    [...value].length <= max &&
    !/[\p{Cc}\p{Cs}]/u.test(multiline ? value.replace(/[\n\r\t]/g, "") : value));
}

const age = z.int().min(0).max(120);
const reason = text(200);
const ageLimit = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("NONE") }),
  z.strictObject({ type: z.literal("ADULT_ONLY"), reason }),
  z.strictObject({ type: z.literal("RANGE"), min: age, max: age, reason }),
]).refine((rule) => rule.type !== "RANGE" || rule.min <= rule.max);

const count = z.int().min(1).max(1000);
const common = {
  title: text(80), description: text(2000, true),
  startsAt: z.iso.datetime({ offset: true }).refine((value) =>
    !value.startsWith("0000") && Number.isFinite(Date.parse(value))),
  minParticipants: count, maxParticipants: count.optional(), ageLimit: ageLimit.optional(),
};
const create = z.discriminatedUnion("organizerType", [
  z.strictObject({ ...common, organizerType: z.literal("INDIVIDUAL"), neighborhood: text(40), place: text(200) }),
  z.strictObject({
    ...common, organizerType: z.literal("ORGANIZATION"),
    targetInfo: text(500, true), safetyNotice: text(1000, true), wishlistEnabled: z.boolean(),
  }),
]).refine((pod) => pod.maxParticipants === undefined || pod.maxParticipants >= pod.minParticipants,
  { path: ["maxParticipants"] });

const fields: Record<string, string> = {
  title: "제목을 1~80자로 입력해 주세요.",
  description: "소개를 1~2,000자로 입력해 주세요.",
  startsAt: "봉사 날짜와 시간을 확인해 주세요.",
  minParticipants: "최소 인원은 1~1,000명으로 입력해 주세요.",
  maxParticipants: "최대 인원은 최소 인원 이상, 1,000명 이하로 입력해 주세요.",
  ageLimit: "연령 조건과 제한 사유를 확인해 주세요.",
  neighborhood: "동네 이름을 1~40자로 입력해 주세요.",
  place: "모임 장소를 1~200자로 입력해 주세요.",
  targetInfo: "봉사 대상을 1~500자로 입력해 주세요.",
  safetyNotice: "안전 안내를 1~1,000자로 입력해 주세요.",
};

export async function parseCreation(request: Request) {
  const raw = await readPodJson(request, 32_768);
  if (raw instanceof Response) return raw;
  const parsed = create.safeParse(raw);
  if (parsed.success) {
    const input = parsed.data;
    if (input.organizerType === "ORGANIZATION") {
      for (const field of ["targetInfo", "safetyNotice"] as const) {
        if (hasSensitiveText(input[field])) {
          return failure(422, "INVALID_FIELD", "봉사 대상과 안전 안내에서 이름, 연락처, 상세 주소나 링크를 빼 주세요.", field);
        }
      }
    }
    return input;
  }
  const field = parsed.error.issues[0].path[0];
  if (typeof field === "string" && Object.hasOwn(fields, field)) {
    return failure(422, "INVALID_FIELD", fields[field], field);
  }
  return failure(422, "INVALID_FIELD", "모집 주체와 입력 항목을 확인해 주세요.");
}

export const podCard = z.object({
  id: z.uuid(), title: z.string(), startsAt: z.string(), neighborhood: z.string(),
  organizerType: z.enum(organizers), status: z.enum(podStates), recruitDeadline: z.string(),
  applicantCount: z.int(), minParticipants: z.int(), remainingSeats: z.int().nullable(),
  hasApplied: z.boolean(),
});

const deposit = z.object({
  id: z.uuid(), podId: z.uuid(), role: z.literal("CREATOR"), amount: z.int().positive(),
  status: z.enum(["HELD", "RETURNABLE", "RETURNED", "DONATED", "FORFEITED"]),
}).nullable();

export const managedResult = z.object({
  data: z.array(z.object({ pod: podCard, deposit, canManageAttendance: z.boolean() })),
  nextCursor: z.uuid().nullable(),
});

export const createdResult = z.object({
  data: z.object({
    pod: podCard.extend({
      description: z.string(), place: z.string(), ageLimit, maxParticipants: z.int().nullable(),
      organizer: z.object({
        id: z.string().regex(/^[uo]_/), nickname: z.string(), profileImageUrl: z.string().nullable(),
      }),
      eligibility: z.literal("ORGANIZER"), eligibilityReason: z.string().nullable(),
      depositPoints: z.int(), myApplicationId: z.null(), canManageAttendance: z.boolean(),
      targetInfo: z.string().nullable(), safetyNotice: z.string().nullable(), wishlistEnabled: z.boolean(),
    }),
    deposit, pointBalance: z.int().nonnegative(),
  }),
});
