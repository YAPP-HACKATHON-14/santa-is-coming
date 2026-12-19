import type { PodDetail } from "@/lib/api/pods";
import type { DonationDetail, DonationTotals, Proof, Settlement } from "@/lib/api/settlement";
import { exampleItems } from "@/lib/example-items";
import { proofImage } from "@/lib/proof-image";

// The exercise has its own example inventory and points. No account or deposit IDs are needed.
export function practiceSettlement(pod?: PodDetail): Settlement {
  const canDonate = !pod || (pod.organizerType === "ORGANIZATION" && pod.wishlistEnabled);
  return {
    podTitle: pod?.title ?? "이웃에게 전할 겨울 꾸러미를 포장해요",
    organizationName: !pod ? "위모 나눔센터" : pod.organizerType === "ORGANIZATION" ? pod.organizer.nickname : null,
    deposit: {
      id: "practice", podId: pod?.id ?? "example", role: "PARTICIPANT",
      amount: pod?.depositPoints ?? 20000, status: "RETURNABLE",
    },
    // Covers all four example items at 99 each, including delivery (2,972,000P).
    pointBalance: canDonate ? 3_000_000 : 0, canReview: false, canReturn: true, canDonate,
    wishlist: canDonate ? exampleItems : [], donationId: null,
  };
}

export function practiceQuote(detail: Settlement, counts: Record<string, number>): DonationTotals {
  const items = detail.wishlist.flatMap(({ id, pricePoints }) =>
    counts[id] ? [{ itemId: id, quantity: counts[id], unitPoints: pricePoints }] : []);
  const itemTotal = items.reduce((sum, row) => sum + row.quantity * row.unitPoints, 0);
  const deliveryFee = 2000;
  const totalPoints = itemTotal + deliveryFee;
  const depositPoints = detail.deposit.amount;
  return {
    items, itemTotal, deliveryFee, totalPoints, depositPoints,
    differencePoints: totalPoints - depositPoints,
  };
}

const proofTypes: Proof["type"][] = ["RECEIPT", "DELIVERY_CONFIRMATION", "CERTIFICATE", "TAX_RECEIPT"];

export function practiceDonation(detail: Settlement, quote: DonationTotals): DonationDetail {
  return {
    id: "practice", podId: detail.deposit.podId, organizationName: detail.organizationName ?? "",
    status: "PAID", createdAt: new Date().toISOString(),
    items: quote.items.map(item => ({
      ...item, name: detail.wishlist.find(row => row.id === item.itemId)!.name,
    })),
    itemTotal: quote.itemTotal, deliveryFee: quote.deliveryFee, totalPoints: quote.totalPoints,
    proofs: proofTypes.map(type => ({
      type, id: "practice-" + type.toLowerCase(), status: "READY", fileName: type.toLowerCase() + ".svg",
    })),
  };
}

export function practiceProofs(donation: DonationDetail) {
  return donation.proofs.map(proof => {
    const url = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(proofImage(donation, proof));
    return { id: proof.id, type: proof.type, urls: { preview: url, download: url } };
  });
}
