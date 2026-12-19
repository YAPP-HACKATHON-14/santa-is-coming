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

// The retry hook retains this closure and its key. Once issued, retry only
// confirmation for the same application, even if the last response was lost.
export function organizationApplication(input: OrgRequest) {
  let requestId: string | undefined;
  return async (key: string) => {
    if (!requestId) {
      const result = await request<Challenge>(organization + "/requests", {
        method: "POST", ...json(key, input),
      });
      if ("error" in result) return result;
      requestId = result.data.requestId;
    }
    // This is the hackathon email simulation. Only an operator can grant access.
    return request<PendingOrg>(organization + "/verify", {
      method: "POST", ...json(key + ":verify", { requestId, code: "141414" }),
    });
  };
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
