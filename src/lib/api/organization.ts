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

// Retain successful steps in the retry hook's closure. Never send an
// organization ID: the server can only create a new, personal demo institution.
export function organizationApplication(input: OrgRequest, alreadyVerified: boolean) {
  let requestId: string | undefined;
  let verified = alreadyVerified;
  return async (key: string) => {
    if (!verified && !requestId) {
      const result = await request<Challenge>(organization + "/requests", {
        method: "POST", ...json(key, input),
      });
      if ("error" in result) {
        if (!["ALREADY_VERIFIED", "ALREADY_APPROVED"].includes(result.error.code)) return result;
        verified = true;
      } else requestId = result.data.requestId;
    }
    if (!verified) {
      const result = await request<PendingOrg>(organization + "/verify", {
        method: "POST", ...json(key + ":verify", { requestId, code: "141414" }),
      });
      if ("error" in result && !["ALREADY_VERIFIED", "ALREADY_APPROVED"].includes(result.error.code)) return result;
      verified = true;
    }
    return request<Approval>(organization + "/demo-approval", {
      method: "POST", headers: { "Idempotency-Key": key + ":demo" },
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
