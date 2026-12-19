import type { CreateForm } from "@/hooks/usePodCreate";
import type { Me } from "../api/onboarding";
import type { AttendanceSheet, MyAttendance, Person } from "../api/pod-activity";
import type { PodDetail } from "../api/pods";
import type { DonationDetail, Quote } from "../api/settlement";
import { previewDetails } from "../preview-pods";
import type { LedgerEntry } from "../api/account-activity";
import type { Application } from "../api/participation";
import { organizationExample, type OrganizationPreview } from "./organization";
import { record } from "./account";
import { sampleDonation } from "./settlement";

const key = "wimo:preview:v2";
const organization = { id: "preview_4", name: "연남 별빛나눔터", neighborhood: "연남동", address: "별빛나눔터 1층 작업실" };
const viewer = "preview-user";
const draftKey = `wimo:create:v1:${viewer}:${organization.id}`;
export const draft = {
  title: "연남동 이웃에게 전할 겨울 꾸러미를 포장해요",
  description: "따뜻한 양말과 손난로를 한 세트씩 담고 짧은 안부 카드를 써요. 처음 오시는 분도 함께할 수 있도록 두 명씩 짝을 지어 진행해요.",
};

export type Scenario = "default" | "welcome" | "verify" | "low" | "applied" | "myPods" |
  "room" | "manager" | "attended" | "reviewed" | "org" | "draft" | "full" |
  "donate" | "donated" | "settings" | "pending" | "operator" | "ledger" | "emptyLedger" | "wishlist";

export type Session = {
  me: Me;
  org: OrganizationPreview;
  ledger: LedgerEntry[];
  cancelled: Application[];
  welcome: boolean;
  pods: PodDetail[];
  sheet: AttendanceSheet;
  attendance: MyAttendance;
  returnedId?: string;
  quote?: Quote;
  donation?: DonationDetail;
  lastWrite?: { key: string; method: string; path: string; body: unknown };
};

export const neighbors: Person[] = ["겨울산책", "하얀장갑", "작은모닥불", "눈꽃"].map((nickname, i) =>
  ({ id: "u_neighbor_" + i, nickname, profileImageUrl: null }));

export function members(pod: PodDetail) {
  // The viewer is the first neighbor and is never counted as a participant in their own pod.
  return pod.canManageAttendance ? neighbors.slice(1) : neighbors.slice(0, 3);
}

export function join(pod: PodDetail) {
  pod.hasApplied = true;
  pod.myApplicationId = crypto.randomUUID();
  pod.applicantCount++;
  if (pod.remainingSeats !== null) pod.remainingSeats--;
}

export function example(scenario: Scenario): Session {
  const me: Me = {
    publicId: neighbors[0].id, isOperator: scenario === "operator",
    id: viewer, region: "연남동", nickname: "겨울산책", bio: "", talents: [], keywords: [],
    profileImageUrl: null, identityVerified: scenario !== "verify" && scenario !== "welcome",
    pointBalance: scenario === "low" ? 5000 : 50000, orgStatus: "APPROVED", organization,
  };
  if (["welcome", "settings", "pending", "operator"].includes(scenario)) {
    me.orgStatus = scenario === "pending" ? "EMAIL_VERIFIED" : "NONE";
    me.organization = null;
  }
  const pods = previewDetails();
  const donating = scenario === "donate" || scenario === "donated" || scenario === "ledger" || scenario === "wishlist";
  const current = donating ? pods[4] : pods[0];
  if (donating) current.wishlistEnabled = true;
  const now = Date.now();
  const day = 86_400_000;
  const attended = donating || scenario === "attended" || scenario === "reviewed";
  if (scenario === "manager") {
    current.canManageAttendance = true;
    current.organizer = neighbors[0];
  }
  if (attended || scenario === "room" || scenario === "manager") {
    current.status = attended ? "ATTENDANCE_CONFIRMED" : scenario === "room" ? "CONFIRMED" : "AWAITING_ATTENDANCE";
    current.startsAt = new Date(now + (scenario === "room" ? 2 : -1) * day).toISOString();
    current.recruitDeadline = new Date(Date.parse(current.startsAt) - 5 * day).toISOString();
    current.applicantCount = 3;
    current.remainingSeats = current.maxParticipants === null ? null : current.maxParticipants - 3;
    if (scenario !== "manager") {
      current.hasApplied = true;
      current.myApplicationId = crypto.randomUUID();
    }
  }
  if (scenario === "applied") join(current);
  if (scenario === "myPods") {
    // Both tabs use one account, with separate applications and hosted pods at each stage.
    const [open, hostedRoom, hostedCancelled, cancelled, hostedOrg, room] = pods;
    join(open);
    join(room);
    cancelled.myApplicationId = crypto.randomUUID();
    for (const pod of [hostedRoom, hostedCancelled]) {
      pod.organizer = neighbors[0];
      pod.canManageAttendance = true;
    }
    hostedOrg.canManageAttendance = true;
    hostedOrg.applicantCount = 2;
    for (const pod of [room, hostedRoom, cancelled, hostedCancelled]) {
      const confirmed = pod === room || pod === hostedRoom;
      pod.status = confirmed ? "CONFIRMED" : "CANCELLED";
      pod.startsAt = new Date(now + (confirmed ? 2 : 1) * day).toISOString();
      pod.recruitDeadline = new Date(Date.parse(pod.startsAt) - 5 * day).toISOString();
      pod.applicantCount = confirmed ? members(pod).length : 1;
      pod.remainingSeats = pod.maxParticipants === null ? null : pod.maxParticipants - pod.applicantCount;
    }
    // Start both histories with the active pod and keep cancelled entries last.
    pods.splice(0, 6, open, hostedOrg, room, hostedRoom, cancelled, hostedCancelled);
  }
  const session: Session = {
    org: organizationExample(me.isOperator), ledger: [], cancelled: [],
    me, pods, welcome: scenario === "welcome",
    donation: scenario === "donated" || scenario === "ledger" ? sampleDonation(current) : undefined,
    sheet: {
      version: 1, submittedAt: null, dueAt: new Date(now + 6 * day).toISOString(),
      entries: members(current).map(({ nickname }) => ({
        nickname, applicationId: crypto.randomUUID(), status: "PENDING", confirmedAt: null, auto: false,
      })),
    },
    attendance: {
      depositId: current.id,
      status: attended ? "ATTENDED" : "PENDING", auto: false,
      confirmedAt: attended ? new Date(now).toISOString() : null,
      review: scenario === "reviewed" ? {
        id: crypto.randomUUID(), author: neighbors[0], podId: current.id,
        targetProfileId: current.organizer.id, body: "처음 만난 이웃들과 함께 걸으니 금방 친해졌어요.",
        createdAt: new Date(now).toISOString(),
      } : null,
    },
  };
  if (scenario === "emptyLedger") me.pointBalance = 0;
  const held = pods.filter(p => p.myApplicationId || (p.canManageAttendance && p.organizerType === "INDIVIDUAL"));
  const balance = me.pointBalance;
  me.pointBalance = 0;
  if (balance || held.length) {
    const initial = balance + held.filter(p => p.status !== "CANCELLED").length * 20000;
    record(session, "CHARGE", initial, initial);
    for (const pod of held) {
      record(session, "DEPOSIT_HOLD", 20000, -20000, pod.id, pod.id);
      if (pod.status === "CANCELLED") record(session, "DEPOSIT_RETURN", 20000, 20000, pod.id, pod.id);
    }
    if (session.donation) record(session, "DONATION", 20000, 0, current.id, current.id, session.donation.id);
    session.ledger.forEach((row, i) => { row.createdAt = new Date(now - (i + 1) * 3600000).toISOString(); });
  }
  return session;
}

export function save(session: Session) {
  sessionStorage.setItem(key, JSON.stringify(session));
}

export function read(): Session {
  const saved = sessionStorage.getItem(key);
  if (saved) return JSON.parse(saved);
  const path = location.pathname;
  const session = example(path === "/" || path === "/onboarding" ? "welcome" : path === "/verify" ? "verify" : "default");
  save(session);
  return session;
}

export function reset() {
  const saved = sessionStorage.getItem(key);
  if (saved) {
    const session = JSON.parse(saved) as Session;
    for (const pod of session.pods) sessionStorage.removeItem("wemo:donate:" + pod.id);
    const prefix = "wimo:create:v1:" + session.me.id + ":";
    sessionStorage.removeItem(prefix);
    if (session.me.organization) sessionStorage.removeItem(prefix + session.me.organization.id);
  }
  sessionStorage.removeItem(key);
  sessionStorage.removeItem(draftKey);
  sessionStorage.removeItem("wemo:create:v1:" + viewer + ":");
}

// Restart changes the viewer. Unlike clearing /dev, it keeps published pods available to join.
export function restart(session: Session) {
  const fresh = example("welcome");
  fresh.me.id = crypto.randomUUID();
  fresh.me.publicId = "u_" + crypto.randomUUID();
  fresh.me.nickname = "새로운 이웃";
  fresh.me.pointBalance = 0;
  fresh.ledger = [];
  const examples = new Set(fresh.pods.map(pod => pod.id));
  const published = session.pods.filter(pod => !examples.has(pod.id) && pod.status === "RECRUITING");
  for (const pod of published) {
    pod.canManageAttendance = false;
    pod.hasApplied = false;
    pod.myApplicationId = null;
    pod.eligibility = "LOGIN_REQUIRED";
  }
  fresh.pods.unshift(...published);
  reset();
  save(fresh);
}

export function start(scenario: Scenario) {
  reset();
  const session = example(scenario);
  save(session);
  if (scenario === "org" || scenario === "draft") {
    const form: CreateForm = {
      organizerType: scenario === "org" ? "ORGANIZATION" : "INDIVIDUAL",
      brief: "동네 이웃을 위한 겨울 꾸러미 포장", ...draft,
      neighborhood: session.me.region, place: "연남동 주민센터 앞",
      date: session.pods[2].startsAt.slice(0, 10), time: "14:00", minimum: "3", maximum: "8",
      targetInfo: "겨울 꾸러미를 신청한 어르신 12가구", safetyNotice: "손을 씻고 위생 장갑을 착용해요.",
      wishlistEnabled: true, ageType: "NONE", minAge: "", maxAge: "", reason: "",
    };
    sessionStorage.setItem(draftKey, JSON.stringify({ form, pendingKey: null }));
  }
  const full = session.pods.find(pod => pod.remainingSeats === 0);
  return scenario === "full" && full ? full.id : session.attendance.depositId;
}
