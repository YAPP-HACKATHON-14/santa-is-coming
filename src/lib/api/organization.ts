import { request } from "./participation";
import type { Item } from "./settlement";

export type OrgRequest = { name: string; email: string; neighborhood: string; address: string };
export type Challenge = { requestId: string; expiresAt: string };
export type PendingOrg = OrgRequest & { requestId: string; orgStatus: "EMAIL_VERIFIED" };
export type Approval = { organizationId: string; orgStatus: "APPROVED" };
export type Wishlist = { version: number; items: (Item & { selected: boolean })[] };

const organization = "/api/me/organization";
const requests = "/api/admin/organization-requests";

function json(key: string, data: object) {
  return {
    headers: { "Content-Type": "application/json", "Idempotency-Key": key },
    body: JSON.stringify(data),
  };
}

export function requestOrganization(input: OrgRequest, key: string) {
  return request<Challenge>(organization + "/requests", { method: "POST", ...json(key, input) });
}

export function verifyOrganization(requestId: string, code: string, key: string) {
  return request<PendingOrg>(organization + "/verify", { method: "POST", ...json(key, { requestId, code }) });
}

export function getPendingOrgs(signal: AbortSignal, cursor?: string) {
  const query = cursor ? "?cursor=" + encodeURIComponent(cursor) : "";
  return request<PendingOrg[]>(requests + query, { signal });
}

export function approveOrganization(requestId: string, key: string) {
  return request<Approval>(requests + "/" + encodeURIComponent(requestId) + "/approve", {
    method: "POST", headers: { "Idempotency-Key": key },
  });
}

export function getWishlist(signal: AbortSignal) {
  return request<Wishlist>(organization + "/wishlist", { signal });
}

export function saveWishlist(itemIds: string[], version: number, key: string) {
  return request<Wishlist>(organization + "/wishlist", {
    method: "PUT", ...json(key, { itemIds, version }),
  });
}
