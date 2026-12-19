import type { LedgerEntry, LedgerKind, PublicProfile } from "../api/account-activity";
import type { PodDetail } from "../api/pods";
import type { Session } from "./state";

export function record(session: Session, type: LedgerKind, amount: number, delta: number,
  podId: string | null = null, depositId: string | null = null, donationId: string | null = null) {
  session.me.pointBalance += delta;
  const row: LedgerEntry = {
    id: crypto.randomUUID(), type, amount, balanceDelta: delta, balanceAfter: session.me.pointBalance,
    podId, depositId, donationId, createdAt: new Date().toISOString(),
  };
  session.ledger.unshift(row);
  return row;
}

export function previewLedger(session: Session, query: URLSearchParams) {
  const type = query.get("type");
  const list = session.ledger.filter(item => !type || type === item.type);
  const after = list.findIndex(item => item.id === query.get("cursor")) + 1;
  const end = after + Number(query.get("limit") || 20);
  return Response.json({ data: list.slice(after, end), nextCursor: list.length > end ? list[end - 1].id : null });
}

export function previewProfile(session: Session, id: string) {
  const { pods, me, attendance } = session;
  const own = me.publicId === id;
  const published = pods.filter(p => p.organizer.id === id && p.status !== "CANCELLED");
  const review = attendance.review;
  const author = review?.author.id === id ? review.author : null;
  const name = own ? me.nickname : published[0]?.organizer.nickname ?? author?.nickname;
  if (!name) return Response.json({ error: { code: "NOT_FOUND", message: "프로필을 찾을 수 없어요." } }, { status: 404 });
  const card = ({ id, title, startsAt }: PodDetail) => ({ id, title, startsAt });
  const data: PublicProfile = {
    id, nickname: name, profileImageUrl: null,
    organizerType: id.startsWith("o_") ? "ORGANIZATION" : "INDIVIDUAL",
    talents: own ? me.talents : [], bio: own ? me.bio : "이웃과 함께 작은 도움을 나누고 있어요.",
    activePods: published.filter(p => p.status !== "ATTENDANCE_CONFIRMED").map(card),
    completedPods: published.filter(p => p.status === "ATTENDANCE_CONFIRMED").map(card),
    receivedReviews: review?.targetProfileId === id ? [review] : [],
  };
  return Response.json({ data });
}
