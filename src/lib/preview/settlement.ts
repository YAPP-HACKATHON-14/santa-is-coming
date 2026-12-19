import type { PodDetail } from "../api/pods";
import type { Deposit, DonationDetail, Quote, Selection, Settlement } from "../api/settlement";
import { record } from "./account";
import type { Session } from "./state";

export const wishlist = [
  { id: "socks", name: "겨울 양말 세트", pricePoints: 9000, imageUrl: null },
  { id: "warmers", name: "손난로 묶음", pricePoints: 6000, imageUrl: null },
  { id: "blanket", name: "무릎 담요", pricePoints: 12000, imageUrl: null },
  { id: "cream", name: "보습 크림", pricePoints: 3000, imageUrl: null },
];
const types = ["RECEIPT", "DELIVERY_CONFIRMATION", "CERTIFICATE", "TAX_RECEIPT"] as const;

function price(items: Selection[], depositPoints: number): Quote {
  const rows = items.map(item => ({
    ...item, unitPoints: wishlist.find(row => row.id === item.itemId)!.pricePoints,
  }));
  const itemTotal = rows.reduce((sum, row) => sum + row.quantity * row.unitPoints, 0);
  const deliveryFee = 2000;
  const totalPoints = itemTotal + deliveryFee;
  return {
    quoteId: crypto.randomUUID(), items: rows, itemTotal, deliveryFee, totalPoints,
    depositPoints, differencePoints: totalPoints - depositPoints,
    expiresAt: new Date(Date.now() + 900000).toISOString(),
  };
}

// The preview has one attended pod per scenario. Its id also identifies the deposit and order.
export function sampleDonation(pod: PodDetail, quote = price([{ itemId: "socks", quantity: 2 }], pod.depositPoints)): DonationDetail {
  return {
    id: pod.id, podId: pod.id, organizationName: pod.organizer.nickname, status: "PAID",
    items: quote.items.map(item => ({ ...item, name: wishlist.find(row => row.id === item.itemId)!.name })),
    itemTotal: quote.itemTotal, deliveryFee: quote.deliveryFee, totalPoints: quote.totalPoints,
    createdAt: new Date().toISOString(),
    proofs: types.map(type => ({ id: type.toLowerCase(), type, status: "READY", fileName: type.toLowerCase() + ".svg" })),
  };
}

export function previewSettlement(
  session: Session, pod: PodDetail, deposit: Deposit, method: string, action: string | undefined, input: string,
) {
  const canReturn = deposit.status === "RETURNABLE";
  const available = pod.organizer.id === "o_preview_4"
    ? session.org.wishlist.items.filter(item => item.selected) : wishlist;
  const canDonate = canReturn && available.length > 0 && pod.organizerType === "ORGANIZATION" && pod.wishlistEnabled;
  const fail = (code: string, message: string) => Response.json({ error: { code, message } }, { status: 409 });
  if (method === "GET" && !action) {
    const data: Settlement = {
      deposit, podTitle: pod.title, organizationName: pod.organizerType === "ORGANIZATION" ? pod.organizer.nickname : null,
      canReturn, canDonate, pointBalance: session.me.pointBalance, wishlist: canDonate ? available : [],
      canReview: deposit.role === "PARTICIPANT" && pod.status === "ATTENDANCE_CONFIRMED" && !session.attendance.review,
      donationId: deposit.status === "DONATED" ? session.donation?.id ?? null : null,
    };
    return Response.json({ data });
  }
  if (method !== "POST" || !canReturn) return fail("NOT_RETURNABLE", "정산 가능한 보증금이 없어요.");
  if (action === "return") {
    session.returnedId = deposit.id;
    record(session, "DEPOSIT_RETURN", deposit.amount, deposit.amount, pod.id, deposit.id);
    deposit.status = "RETURNED";
  } else {
    if (!canDonate) return fail("DONATION_DISABLED", "물품을 기부할 수 없어요.");
    if (action === "donation-quotes") {
      const items: Selection[] = JSON.parse(input).items;
      if (!items?.length || items.some(i => !available.some(row => row.id === i.itemId)
        || !Number.isInteger(i.quantity) || i.quantity < 1 || i.quantity > 99)) {
        return fail("INVALID_ITEM", "물품과 수량을 확인해 주세요.");
      }
      session.quote = price(items, deposit.amount);
      return Response.json({ data: session.quote });
    }
    const quote = session.quote;
    if (action !== "donations" || !quote || quote.quoteId !== JSON.parse(input).quoteId || Date.parse(quote.expiresAt) <= Date.now()) {
      return fail("QUOTE_CHANGED", "금액을 다시 확인해 주세요.");
    }
    if (quote.differencePoints > session.me.pointBalance) return fail("INSUFFICIENT_POINTS", "포인트가 부족해요.");
    session.donation = sampleDonation(pod, quote);
    record(session, "DONATION", quote.totalPoints, -quote.differencePoints, pod.id, deposit.id, pod.id);
    deposit.status = "DONATED";
  }
  delete session.quote;
  const data = { deposit, pointBalance: session.me.pointBalance, ledgerId: session.ledger[0].id };
  return Response.json({ data: action === "return" ? data : { ...data, donationId: pod.id, status: "PAID" } });
}
