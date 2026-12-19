import type { Onboarding } from "../api/onboarding";
import type { Application, Wallet } from "../api/participation";
import type { AttendanceCorrection, AttendanceSubmit } from "../api/pod-activity";
import type { CreatePod, ManagedPod } from "../api/pod-creation";
import type { PodDetail } from "../api/pods";
import { asCard, byStart } from "../preview-pods";
import { previewLedger, previewProfile, record } from "./account";
import { previewOrganization } from "./organization";
import { previewSettlement } from "./settlement";
import { draft, join, members, neighbors, read, restart, save, type Session } from "./state";

const cost = 20000;
const ok = (data: unknown) => Response.json({ data });
const page = (data: unknown[], nextCursor: string | null = null) => Response.json({ data, nextCursor });
const error = (code: string, message: string, status = 409) => Response.json({ error: { code, message } }, { status });
const missing = () => error("NOT_FOUND", "봉사팟을 찾을 수 없어요.", 404);
const now = () => new Date().toISOString();

function deposit(pod: PodDetail, role: "PARTICIPANT" | "CREATOR", session?: Session) {
  return {
    id: pod.id, podId: pod.id, role, amount: cost,
    status: pod.status === "CANCELLED" || session?.returnedId === pod.id ? "RETURNED"
      : session?.donation?.podId === pod.id ? "DONATED"
      : role === "PARTICIPANT" && pod.status === "ATTENDANCE_CONFIRMED" ? "RETURNABLE" : "HELD",
  } as const;
}

function history(session: Session): Application[] {
  const active = session.pods.filter(p => p.myApplicationId).map<Application>(p => ({
    applicationId: p.myApplicationId!, pod: asCard(p),
    createdAt: new Date(Math.min(Date.now(), Date.parse(p.recruitDeadline))).toISOString(),
    status: "APPLIED",
    canCancel: p.status === "RECRUITING" && Date.parse(p.recruitDeadline) > Date.now(),
    deposit: deposit(p, "PARTICIPANT", session),
  }));
  return [...active, ...session.cancelled];
}

function managed({ pods }: Session): ManagedPod[] {
  return pods.filter(p => p.canManageAttendance).map(p => ({
    pod: asCard(p), canManageAttendance: true,
    deposit: p.organizerType === "ORGANIZATION" ? null : { ...deposit(p, "CREATOR"), role: "CREATOR" },
  }));
}

function wallet(session: Session): Wallet {
  const held = [...history(session), ...managed(session)].filter(row =>
    row.deposit?.status === "HELD" || row.deposit?.status === "RETURNABLE");
  return {
    heldPoints: held.length * cost, pointBalance: session.me.pointBalance,
    pointsPerWon: 1, creatorDepositPoints: cost, participantDepositPoints: cost,
  };
}

function detail(pod: PodDetail, session: Session): PodDetail {
  const eligibility = pod.canManageAttendance ? "ORGANIZER" : pod.hasApplied ? "ALREADY_APPLIED"
    : pod.status !== "RECRUITING" ? "CLOSED" : pod.remainingSeats === 0 ? "FULL"
    : session.welcome ? "LOGIN_REQUIRED" : !session.me.identityVerified ? "NEEDS_VERIFICATION" : "AVAILABLE";
  return { ...pod, eligibility, eligibilityReason: eligibility === "FULL" ? "모집 정원이 찼어요." : null };
}

function register(session: Session, data: CreatePod) {
  const { me } = session;
  const org = data.organizerType === "ORGANIZATION" ? me.organization : null;
  if (!org && data.organizerType === "ORGANIZATION") return error("ORG_NOT_APPROVED", "기관 승인이 필요해요.", 403);
  if (!org && me.pointBalance < cost) return error("INSUFFICIENT_POINTS", "포인트가 부족해요.");
  const pod: PodDetail = {
    ...data, id: crypto.randomUUID(), status: "RECRUITING",
    neighborhood: data.organizerType === "INDIVIDUAL" ? data.neighborhood : org!.neighborhood,
    place: data.organizerType === "INDIVIDUAL" ? data.place : org!.address,
    organizer: { id: org ? "o_" + org.id : me.publicId, nickname: org?.name ?? me.nickname, profileImageUrl: null },
    recruitDeadline: new Date(Date.parse(data.startsAt) - 5 * 86_400_000).toISOString(),
    maxParticipants: data.maxParticipants ?? null, remainingSeats: data.maxParticipants ?? null,
    ageLimit: data.ageLimit ?? { type: "NONE" }, applicantCount: 0, depositPoints: cost,
    targetInfo: data.organizerType === "ORGANIZATION" ? data.targetInfo : null,
    safetyNotice: data.organizerType === "ORGANIZATION" ? data.safetyNotice : null,
    wishlistEnabled: data.organizerType === "ORGANIZATION" && data.wishlistEnabled,
    hasApplied: false, myApplicationId: null, canManageAttendance: true,
    eligibility: "ORGANIZER", eligibilityReason: null,
  };
  session.pods.unshift(pod);
  if (!org) record(session, "DEPOSIT_HOLD", cost, -cost, pod.id, pod.id);
  return ok({ pod, deposit: managed(session)[0].deposit, pointBalance: me.pointBalance });
}

function activity(session: Session, pod: PodDetail, path: string, method: string, input: string) {
  const { attendance, sheet } = session;
  if (path === "room") {
    if (pod.status !== "CONFIRMED") return error("ROOM_CLOSED", "아직 팟 방이 열리지 않았어요.");
    return ok({ podId: pod.id, startsAt: pod.startsAt, place: pod.place, members: members(pod) });
  }
  if (path === "reviews" && method === "POST") {
    if (attendance.status !== "ATTENDED") return error("NOT_ATTENDED", "참석한 후 후기를 작성해 주세요.");
    attendance.review = { id: crypto.randomUUID(), podId: pod.id, author: neighbors[0],
      targetProfileId: pod.organizer.id, body: JSON.parse(input).body, createdAt: now() };
    return ok(attendance.review);
  }
  if (!path.startsWith("attendance")) return missing();
  if (path === "attendance/me") return ok({ ...attendance, depositId: pod.id });
  if (!pod.canManageAttendance || !["AWAITING_ATTENDANCE", "ATTENDANCE_CONFIRMED"].includes(pod.status)) {
    return error("ATTENDANCE_NOT_OPEN", "출석 확인 전이에요.");
  }
  if (method === "PUT" || method === "PATCH") {
    const change: AttendanceSubmit | AttendanceCorrection = JSON.parse(input);
    const changes = "entries" in change ? change.entries : [{ applicationId: path.split("/")[1], status: change.status }];
    for (const entry of sheet.entries) {
      const item = changes.find(row => row.applicationId === entry.applicationId);
      if (item) Object.assign(entry, { status: item.status, confirmedAt: now() });
    }
    sheet.version++;
    sheet.submittedAt = now();
    pod.status = "ATTENDANCE_CONFIRMED";
  }
  return ok(sheet);
}

// The simulator only receives requests from our UI. Unknown routes never fall through to fetch.
function respond(session: Session, url: URL, method: string, input: string): Response {
  const { me, pods } = session;
  const { pathname, searchParams: query } = url;
  const org = previewOrganization(session, url, method, input);
  if (org) return org;
  const profile = pathname.match(/^\/api\/profiles\/([^/]+)$/);
  if (profile && method === "GET") {
    const id = profile[1];
    if (me.organization && id === "o_" + me.organization.id && !pods.some(p => p.organizer.id === id)) {
      return ok({ id, nickname: me.organization.name, profileImageUrl: null, organizerType: "ORGANIZATION",
        bio: "", talents: [], activePods: [], completedPods: [], receivedReviews: [] });
    }
    return previewProfile(session, id);
  }
  switch (method + " " + pathname) {
    case "GET /api/me": return ok(me);
    case "POST /api/onboarding": {
      const data: Onboarding = JSON.parse(input);
      me.region = data.region;
      me.nickname = data.nickname || me.nickname;
      me.bio = data.bio ?? me.bio;
      me.talents = data.talents ?? me.talents;
      me.keywords = data.keywords ?? me.keywords;
      session.welcome = false;
      return ok(me);
    }
    case "GET /api/me/history": return previewLedger(session, query);
    case "GET /api/me/wallet": return ok(wallet(session));
    case "GET /api/me/applications": return page(history(session));
    case "GET /api/me/pods": return page(managed(session));
    case "POST /api/me/identity":
      me.identityVerified = true;
      return ok({ identityVerified: true });
    case "POST /api/me/charges": {
      const amount = Number(JSON.parse(input).amountWon);
      record(session, "CHARGE", amount, amount);
      return ok({ creditedPoints: amount, pointBalance: me.pointBalance });
    }
    case "POST /api/me/refund-requests": {
      const { points } = JSON.parse(input);
      if (points > me.pointBalance) return error("INSUFFICIENT_POINTS", "포인트가 부족해요.");
      const row = record(session, "REFUND_REQUEST", points, 0);
      return ok({ requestId: row.id, points, status: "REQUESTED", createdAt: row.createdAt });
    }
    case "POST /api/pods/draft":
      return ok(draft);
    case "POST /api/pods": return register(session, JSON.parse(input));
    case "GET /api/pods": {
      const offset = Number(query.get("cursor") ?? 0);
      const limit = Number(query.get("limit") ?? 6);
      const available = pods.filter(p => p.status === "RECRUITING"
        && (!query.get("region") || query.get("region") === p.neighborhood)
        && (!query.get("organizerType") || query.get("organizerType") === p.organizerType));
      const end = offset + limit;
      return page(available.sort(byStart).slice(offset, end).map(asCard), end < available.length ? String(end) : null);
    }
  }
  if (method === "GET" && session.donation && pathname === "/api/donations/" + session.donation.id) {
    return ok(session.donation);
  }
  const settlement = pathname.match(/^\/api\/deposits\/([^/]+)(?:\/(.*))?$/);
  if (settlement) {
    const hold = history(session).find(row => row.deposit.id === settlement[1])?.deposit
      ?? managed(session).find(row => row.deposit?.id === settlement[1])?.deposit;
    const pod = pods.find(p => p.id === hold?.podId);
    return pod && hold ? previewSettlement(session, pod, hold, method, settlement[2], input) : missing();
  }
  const match = pathname.match(/^\/api\/pods\/([^/]+)(?:\/(.*))?$/);
  const pod = pods.find(p => p.id === match?.[1]);
  if (!match || !pod) return missing();
  if (!match[2] && method === "GET") return ok(detail(pod, session));
  if (method === "DELETE" && match[2]?.startsWith("applications/")) {
    const item = history(session).find(row => row.applicationId === pod.myApplicationId);
    if (!item || match[2] !== "applications/" + item.applicationId) return missing();
    if (!item.canCancel) return error("CANCELLATION_CLOSED", "모집 마감 후에는 취소할 수 없어요.");
    const returned = { ...item.deposit, id: item.applicationId, status: "RETURNED" } as const;
    for (const row of session.ledger) if (row.depositId === pod.id) row.depositId = returned.id;
    pod.hasApplied = false;
    pod.myApplicationId = null;
    pod.applicantCount--;
    if (pod.remainingSeats !== null) pod.remainingSeats++;
    session.cancelled.unshift({ ...item, pod: asCard(pod), status: "CANCELLED", canCancel: false, deposit: returned });
    record(session, "DEPOSIT_RETURN", cost, cost, pod.id, returned.id);
    return ok({ applicationId: item.applicationId, deposit: returned, status: "CANCELLED",
      hasApplied: false, pointBalance: me.pointBalance });
  }
  if (match[2] === "applications" && method === "POST") {
    if (pod.hasApplied) return error("ALREADY_APPLIED", "이미 신청했어요.");
    if (detail(pod, session).eligibility !== "AVAILABLE") return error("INVALID_STATE", "신청할 수 없어요.");
    if (me.pointBalance < cost) return error("INSUFFICIENT_POINTS", "포인트가 부족해요.");
    join(pod);
    record(session, "DEPOSIT_HOLD", cost, -cost, pod.id, pod.id);
    return ok({ hasApplied: true, pointBalance: me.pointBalance });
  }
  return activity(session, pod, match[2] ?? "", method, input);
}

export async function previewRequest(path: string, options: RequestInit) {
  const method = options.method ?? "GET";
  const headers = new Headers(options.headers);
  const key = headers.get("Idempotency-Key");
  if (method !== "GET") await new Promise(resolve => setTimeout(resolve, 300));
  options.signal?.throwIfAborted();
  const session = read();
  const url = new URL(path, location.origin);
  const publicRead = method === "GET" && /^\/api\/(?:pods(?:\/[^/]+)?|profiles\/[^/]+)$/.test(url.pathname);
  if (session.welcome && !publicRead && path !== "/api/onboarding") {
    return error("UNAUTHENTICATED", "동네를 먼저 설정해 주세요.", 401);
  }
  if (method === "POST" && url.pathname === "/api/me/restart") {
    if (headers.get("X-Wimo-User") !== session.me.id) {
      return error("SESSION_CHANGED", "현재 계정이 바뀌었어요. 다시 확인해 주세요.");
    }
    if (options.body || url.search) return error("INVALID_FIELD", "요청 형식을 확인해 주세요.", 422);
    restart(session);
    return ok({ restarted: true });
  }
  if (method === "POST" && url.pathname === "/api/me/organization/demo-approval"
    && (options.body || url.search || !key || !/^[A-Za-z0-9._:-]{1,128}$/.test(key))) {
    return error("INVALID_FIELD", "요청 형식을 확인해 주세요.", 422);
  }
  const last = session.lastWrite;
  if (key && last?.key === key && last.method === method && last.path === path) return Response.json(last.body);
  const result = respond(session, url, method, String(options.body ?? "{}"));
  if (!result.ok && path === "/api/me/organization/verify") save(session);
  if (result.ok && method !== "GET") {
    if (key) session.lastWrite = { key, method, path, body: await result.clone().json() };
    save(session);
  }
  return result;
}
