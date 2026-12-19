import type { Challenge, OrgRequest, PendingOrg, Wishlist } from "../api/organization";
import { exampleItems as wishlist } from "../example-items";
import type { Session } from "./state";

export type OrganizationPreview = {
  challenge?: Challenge & { form: OrgRequest; attempts: number };
  verified?: Pick<OrgRequest, "name" | "neighborhood" | "address">;
  issuedAt: number[];
  pending: PendingOrg[];
  wishlist: Wishlist;
};

export function organizationExample(operator: boolean): OrganizationPreview {
  return {
    pending: operator ? [{
      requestId: crypto.randomUUID(), orgStatus: "EMAIL_VERIFIED",
      name: "햇살 나눔터", email: "sunshine@example.invalid",
      neighborhood: "연남동", address: "햇살 나눔터 2층 교육실",
    }] : [],
    issuedAt: [],
    wishlist: { version: 1, items: wishlist.map((item, index) => ({ ...item, selected: index < 3 })) },
  };
}

const fail = (code: string, message: string, status = 409) =>
  Response.json({ error: { code, message } }, { status });
const expired = () => fail("CODE_EXPIRED", "인증 번호가 만료됐어요. 새 번호를 요청해 주세요.");

export function previewOrganization(
  session: Session, url: URL, method: string, input: string,
): Response | undefined {
  const { pathname } = url;
  const { me, org } = session;
  const queue = "/api/admin/organization-requests";
  const approval = pathname.match(/^\/api\/admin\/organization-requests\/([^/]+)\/approve$/);
  if (pathname === queue || approval) {
    if (!me.isOperator) return fail("FORBIDDEN", "운영자만 접근할 수 있어요.", 403);
    if (method === "GET" && pathname === queue) {
      return Response.json({ data: org.pending, nextCursor: null });
    }
    if (method === "POST" && approval) {
      // Only another applicant appears in the queue. The operator never acquires their membership.
      const index = org.pending.findIndex(row => row.requestId === approval[1]);
      if (index === -1) return fail("NOT_FOUND", "기관 신청을 찾을 수 없어요.", 404);
      org.pending.splice(index, 1);
      return Response.json({ data: { organizationId: "o_" + crypto.randomUUID(), orgStatus: "APPROVED" } });
    }
    return;
  }

  if (method === "POST" && pathname === "/api/me/organization/demo-approval") {
    if (me.orgStatus === "EMAIL_VERIFIED") {
      // The "pending" example starts after verification and has no user-entered form.
      const { name, neighborhood, address } = org.verified ?? {
        name: "위모 나눔센터", neighborhood: me.region, address: "나눔센터 1층 교육실",
      };
      me.organization = { id: crypto.randomUUID(), name: "[체험] " + name, neighborhood, address };
      me.orgStatus = "APPROVED";
      org.wishlist = { version: 1, items: wishlist.map(item => ({ ...item, selected: false })) };
      delete org.verified;
    }
    if (me.orgStatus !== "APPROVED" || !me.organization) {
      return fail("EMAIL_NOT_VERIFIED", "기관 모의 인증을 먼저 완료해 주세요.");
    }
    return Response.json({ data: { organizationId: "o_" + me.organization.id, orgStatus: me.orgStatus } });
  }

  if (pathname === "/api/me/organization/wishlist") {
    if (!me.organization || me.orgStatus !== "APPROVED") {
      return fail("ORG_NOT_APPROVED", "승인된 기관 담당자만 위시리스트를 관리할 수 있어요.", 403);
    }
    if (method === "PUT") {
      const { itemIds, version }: { itemIds: string[]; version: number } = JSON.parse(input);
      const list = org.wishlist;
      if (version !== list.version) return fail("STALE_VERSION", "위시리스트가 변경됐어요. 다시 선택해 주세요.");
      if (!Array.isArray(itemIds) || itemIds.length !== new Set(itemIds).size
        || itemIds.some(id => !list.items.some(item => item.id === id))) {
        return fail("INVALID_ITEM", "목록에 있는 물품을 중복 없이 선택해 주세요.", 422);
      }
      list.version++;
      for (const item of list.items) item.selected = itemIds.includes(item.id);
      delete session.quote;
    }
    if (method === "GET" || method === "PUT") return Response.json({ data: org.wishlist });
    return;
  }

  if (method !== "POST" || !["/api/me/organization/requests", "/api/me/organization/verify"].includes(pathname)) return;
  if (me.orgStatus === "APPROVED") return fail("ALREADY_APPROVED", "이미 승인된 신청이에요.");
  if (me.orgStatus === "EMAIL_VERIFIED") return fail("ALREADY_VERIFIED", "이미 이메일 확인을 마쳤어요.");
  if (pathname.endsWith("/requests")) {
    const form: OrgRequest = JSON.parse(input);
    if (![form.name, form.neighborhood, form.address].every(value => value?.trim())
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      return fail("INVALID_FIELD", "기관 정보와 이메일 주소를 확인해 주세요.", 422);
    }
    const now = Date.now();
    org.issuedAt = org.issuedAt.filter(at => now - at < 60_000);
    if (org.issuedAt.length >= 3) return fail("RATE_LIMITED", "잠시 후 다시 시도해 주세요.", 429);
    org.issuedAt.push(now);
    const data = { requestId: crypto.randomUUID(), expiresAt: new Date(now + 600_000).toISOString() };
    org.challenge = { ...data, form, attempts: 0 };
    return Response.json({ data }, { status: 202 });
  }

  const { requestId, code } = JSON.parse(input);
  const challenge = org.challenge;
  if (!challenge || challenge.requestId !== requestId || Date.parse(challenge.expiresAt) <= Date.now()
    || challenge.attempts >= 5) return expired();
  if (code !== "141414") {
    challenge.attempts++;
    return challenge.attempts >= 5 ? expired() : fail("INVALID_CODE", "인증 번호가 맞지 않아요.", 422);
  }
  me.orgStatus = "EMAIL_VERIFIED";
  const { name, neighborhood, address } = challenge.form;
  org.verified = { name: name.trim(), neighborhood: neighborhood.trim(), address: address.trim() };
  delete org.challenge;
  return Response.json({ data: { ...challenge.form, requestId, orgStatus: me.orgStatus } });
}
