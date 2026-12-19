import type { CreateForm } from "@/hooks/usePodCreate";
import type { Me } from "../api/onboarding";
import type { AttendanceSheet, MyAttendance, Person } from "../api/pod-activity";
import type { PodDetail } from "../api/pods";
import type { DonationDetail, Quote } from "../api/settlement";
import { previewDetails } from "../preview-pods";
import { sampleDonation } from "./settlement";

const key = "wimo:preview:v1";
const organization = { id: "o_preview", name: "연남 별빛나눔터", neighborhood: "연남동", address: "별빛나눔터 1층 작업실" };
const viewer = "preview-user";
const draftKey = `wimo:create:v1:${viewer}:${organization.id}`;
export const draft = {
  title: "연남동 이웃에게 전할 겨울 꾸러미를 포장해요",
  description: "따뜻한 양말과 손난로를 한 세트씩 담고 짧은 안부 카드를 써요. 처음 오시는 분도 함께할 수 있도록 두 명씩 짝을 지어 진행해요.",
};

export type Scenario = "default" | "welcome" | "verify" | "low" | "applied" | "history" |
  "managed" | "room" | "manager" | "attended" | "reviewed" | "org" | "draft" | "full" |
  "donate" | "donated";

export type Session = {
  me: Me;
  welcome: boolean;
  pods: PodDetail[];
  sheet: AttendanceSheet;
  attendance: MyAttendance;
  returnedId?: string;
  quote?: Quote;
  donation?: DonationDetail;
  lastWrite?: { key: string; body: unknown };
};

export const neighbors: Person[] = ["겨울산책", "하얀장갑", "작은모닥불"].map((nickname, i) =>
  ({ id: "u_neighbor_" + i, nickname, profileImageUrl: null }));

export function join(pod: PodDetail) {
  pod.hasApplied = true;
  pod.myApplicationId = crypto.randomUUID();
  pod.applicantCount++;
  if (pod.remainingSeats !== null) pod.remainingSeats--;
}

export function example(scenario: Scenario): Session {
  const me: Me = {
    publicId: neighbors[0].id, isOperator: false,
    id: viewer, region: "연남동", nickname: "겨울산책", bio: "", talents: [], keywords: [],
    profileImageUrl: null, identityVerified: scenario !== "verify" && scenario !== "welcome",
    pointBalance: scenario === "low" ? 5000 : 50000, orgStatus: "APPROVED", organization,
  };
  const pods = previewDetails();
  const donating = scenario === "donate" || scenario === "donated";
  const current = donating ? pods[4] : pods[0];
  if (donating) current.wishlistEnabled = true;
  const now = Date.now();
  const day = 86_400_000;
  const attended = donating || scenario === "attended" || scenario === "reviewed";
  if (scenario === "managed" || scenario === "manager") {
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
  if (scenario === "applied" || scenario === "history") join(current);
  if (scenario === "history" || scenario === "managed") {
    const own = scenario === "managed";
    const other = pods[4];
    other.canManageAttendance = own;
    if (!own) join(other);
    other.status = "CONFIRMED";
    other.startsAt = new Date(now + 2 * day).toISOString();
    other.recruitDeadline = new Date(now - 3 * day).toISOString();
    other.applicantCount = 3;
    if (other.maxParticipants !== null) other.remainingSeats = other.maxParticipants - other.applicantCount;
    const cancelled = pods[1];
    cancelled.status = "CANCELLED";
    cancelled.canManageAttendance = own;
    if (!own) cancelled.myApplicationId = crypto.randomUUID();
  }
  return {
    me, pods, welcome: scenario === "welcome",
    donation: scenario === "donated" ? sampleDonation(current) : undefined,
    sheet: {
      version: 1, submittedAt: null, dueAt: new Date(now + 6 * day).toISOString(),
      entries: neighbors.map(({ nickname }) => ({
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
  sessionStorage.removeItem(key);
  sessionStorage.removeItem(draftKey);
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
  if (scenario === "donate") sessionStorage.removeItem("wemo:donate:" + session.attendance.depositId);
  return scenario === "full" && full ? full.id : session.attendance.depositId;
}
