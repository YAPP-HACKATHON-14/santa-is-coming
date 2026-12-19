import "server-only";

import { z } from "zod";
import { organizers, podStates, type PodCard, type PodDetail } from "@/lib/api/pods";
import { isLocalPodPreview } from "@/lib/local-preview";
import { failure } from "./profile";
import { createPublicDbClient } from "./server";
import { hasSessionCookie, profileSession } from "./session";

const filters = z.strictObject({
  region: z.union([z.literal(""), z.string().trim().min(1).max(40)]).optional(),
  organizerType: z.enum(organizers).optional(),
  status: z.enum(podStates).default("RECRUITING"),
  limit: z.string().regex(/^[1-9]\d?$/).transform(Number).pipe(z.number().max(50)).default(20),
  cursor: z.string().min(1).max(1024).regex(/^[A-Za-z0-9_-]+$/).optional(),
});
const cursorSchema = z.tuple([z.iso.datetime({ offset: true }), z.uuid(), z.string()]);
const headers = { "Cache-Control": "private, no-store" };

function parseCursor(value: string) {
  try {
    return cursorSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString()));
  } catch {
    return null;
  }
}

const invalid = () => failure(422, "INVALID_FIELD", "검색 조건을 확인해 주세요.");
const unavailable = () => failure(503, "UNAVAILABLE", "봉사팟을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.");
const missing = () => failure(404, "NOT_FOUND", "봉사팟을 찾을 수 없어요.");

export async function readPods(request: Request, id?: string) {
  if (id !== undefined && !z.uuid().safeParse(id).success) return missing();
  const params = new URL(request.url).searchParams;
  const parsed = filters.safeParse(Object.fromEntries(params));
  if (!parsed.success || (id && params.size) || new Set(params.keys()).size !== params.size) {
    return invalid();
  }
  const { region, status, organizerType, limit, cursor } = parsed.data;

  try {
    // Never mint a new account when browsing. Only cookie-free requests use anon.
    const preview = await isLocalPodPreview();
    const session = !preview && (await hasSessionCookie()) ? await profileSession(false) : null;
    if (session?.failure === 401) {
      return failure(401, "UNAUTHENTICATED", "로그인 정보를 확인할 수 없어요. 다시 시도해 주세요.");
    }
    if (session?.failure === 429) return failure(429, "RATE_LIMITED", "잠시 후 다시 시도해 주세요.");
    if (session?.failure) return unavailable();
    let neighborhood = region;
    if (!id && region === undefined && session) {
      const profile = await session.db.from("profiles").select("region")
        .eq("id", session.userId).abortSignal(AbortSignal.timeout(5000)).maybeSingle();
      if (profile.error) return unavailable();
      neighborhood = profile.data?.region;
    }

    const scope = (preview ? "preview:" : "") + JSON.stringify([neighborhood || "", organizerType, status]);
    const after = cursor ? parseCursor(cursor) : null;
    if (cursor && after?.[2] !== scope) return invalid();
    let data;
    if (preview) {
      const { previewPods } = await import("@/lib/preview-pods");
      data = previewPods({ id, region, organizerType, status, after });
    } else {
      const db = session?.db ?? createPublicDbClient();
      const result = await db.rpc("read_pods", id ? { p_id: id } : {
        p_region: neighborhood || undefined,
        p_organizer: organizerType,
        p_status: status,
        p_after: after?.[0],
        p_after_id: after?.[1],
        p_limit: limit + 1,
      }).abortSignal(AbortSignal.timeout(6000));
      if (result.error || !Array.isArray(result.data)) return unavailable();
      data = result.data;
    }

    if (id) {
      if (!data.length) return missing();
      return Response.json({ data: data[0] as PodDetail }, { headers });
    }
    const rows = data.slice(0, limit) as PodCard[];
    const last = rows.at(-1);
    const nextCursor = data.length > limit && last
      ? Buffer.from(JSON.stringify([last.startsAt, last.id, scope])).toString("base64url")
      : null;
    return Response.json({ data: rows, nextCursor }, { headers });
  } catch {
    return unavailable();
  }
}
