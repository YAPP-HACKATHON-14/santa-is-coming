import { request, type Application } from "./participation";

export type Deposit = Application["deposit"];
export type Item = { id: string; name: string; pricePoints: number; imageUrl: string | null };

export type Settlement = {
  podTitle: string;
  organizationName: string | null;
  deposit: Deposit;
  pointBalance: number;
  canReview: boolean;
  canReturn: boolean;
  canDonate: boolean;
  wishlist: Item[];
  donationId: string | null;
};

export type Settled = { deposit: Deposit; pointBalance: number; ledgerId: string };
export type Selection = { itemId: string; quantity: number };
export type DonationTotals = {
  items: (Selection & { unitPoints: number })[];
  itemTotal: number;
  deliveryFee: number;
  totalPoints: number;
  depositPoints: number;
  differencePoints: number;
};
export type Quote = DonationTotals & {
  quoteId: string;
  expiresAt: string;
};
export type DonationResult = Settled & { donationId: string; status: "PAID" };

export type Proof = {
  id: string;
  type: "RECEIPT" | "DELIVERY_CONFIRMATION" | "CERTIFICATE" | "TAX_RECEIPT";
  status: "PENDING" | "READY";
  fileName: string | null;
};

export type DonationDetail = {
  id: string;
  podId: string;
  organizationName: string;
  status: "PAID" | "CANCELLED";
  items: (Selection & { name: string; unitPoints: number })[];
  itemTotal: number;
  deliveryFee: number;
  totalPoints: number;
  createdAt: string;
  proofs: Proof[];
};

function depositPath(id: string) {
  return "/api/deposits/" + encodeURIComponent(id);
}

function donationPath(id: string) {
  return "/api/donations/" + encodeURIComponent(id);
}

export function getSettlement(id: string, signal: AbortSignal) {
  return request<Settlement>(depositPath(id), { signal });
}

export function returnDeposit(id: string, key: string) {
  return request<Settled>(depositPath(id) + "/return", {
    method: "POST", headers: { "Idempotency-Key": key },
  });
}

export function quoteDonation(id: string, items: Selection[], signal: AbortSignal) {
  return request<Quote>(depositPath(id) + "/donation-quotes", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items }), signal,
  });
}

export function donate(id: string, quoteId: string, key: string) {
  return request<DonationResult>(depositPath(id) + "/donations", {
    method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify({ quoteId }),
  });
}

export function getDonation(id: string, signal: AbortSignal) {
  return request<DonationDetail>(donationPath(id), { signal });
}

export function proofUrl(donationId: string, proofId: string, download = false) {
  return donationPath(donationId) + "/proofs/" + encodeURIComponent(proofId) + (download ? "?download=true" : "");
}
