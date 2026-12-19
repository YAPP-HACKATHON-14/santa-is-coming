/* global fetch */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.ORG_TEST_ORIGIN?.trim().replace(/\/$/, "");
const requests = "me/organization/requests";
const verify = "me/organization/verify";
const simulate = "me/organization/demo-approval";
const wishlist = "me/organization/wishlist";
const pending = "admin/organization-requests";
const approve = id => pending + "/" + id + "/approve";
const clear = { itemIds: [], version: 1 };
const org = {
  name: "[QA13] 겨울나눔터", neighborhood: "테스트동",
  email: "qa-" + randomUUID() + "@example.invalid", address: "가상 나눔터 1층",
};

test("the public wishlist exercise opens without login or an application", { skip: !origin }, async () => {
  const page = await fetch(origin + "/settings/organization-demo", { redirect: "error" });
  assert.equal(page.status, 200);
  assert.ok(!page.headers.getSetCookie().some(cookie => cookie.startsWith("wimo-session")));
  const html = await page.text();
  assert.match(html, /기관 위시리스트 체험/);
  assert.match(html, /type="checkbox"/);
  assert.doesNotMatch(html, /type="email"|one-time-code|141414/);
});

test("all seven organization routes require a verified session", { skip: !origin }, async () => {
  const guest = browser(origin);
  const denied = await Promise.all([
    guest.post(requests, org, 401), guest.post(verify, { requestId: randomUUID(), code: "141414" }, 401),
    guest.post(simulate, undefined, 401), guest.get(pending, 401), guest.post(approve(randomUUID()), undefined, 401),
    guest.get(wishlist, 401), guest.put(wishlist, clear, 401),
  ]);
  for (const result of denied) assert.equal(result.error.code, "UNAUTHENTICATED");
});

// Opt-in creates two QA profiles and a personal demo organization.
test("only the verified applicant can open a separate demo organization without operator privileges", {
  skip: !origin || env.ORG_TEST_WRITE !== "1",
}, async () => {
  const applicant = browser(origin);
  const other = browser(origin);
  for (const user of [applicant, other]) {
    const profile = { region: "테스트동", nickname: "S13QA" + randomUUID().slice(0, 8) };
    const { data } = await user.post("onboarding", profile, 200);
    assert.equal(data.isOperator, false);
    assert.equal(data.orgStatus, "NONE");
  }
  await applicant.post(simulate, undefined, 422, null);
  await applicant.post(simulate, { organizationId: randomUUID() }, 422);
  await applicant.post(simulate + "?requestId=" + randomUUID(), undefined, 422);
  assert.equal((await applicant.post(simulate, undefined, 409)).error.code, "EMAIL_NOT_VERIFIED");
  await applicant.post(requests, org, 422, null);
  await applicant.post(requests, { ...org, isOperator: true }, 422);
  await applicant.post(requests, { ...org, email: "invalid" }, 422);
  const key = randomUUID();
  const challenge = (await applicant.post(requests, org, 202, key)).data;
  assert.deepEqual(Object.keys(challenge).sort(), ["expiresAt", "requestId"]);
  assert.deepEqual((await applicant.post(requests, org, 202, key)).data, challenge);
  const changed = await applicant.post(requests, { ...org, address: "가상 도서관" }, 409, key);
  assert.equal(changed.error.code, "KEY_REUSED");

  const { requestId } = challenge;
  const input = { requestId, code: "141414" };
  assert.equal((await other.post(verify, input, 409)).error.code, "CODE_EXPIRED");
  assert.equal((await other.get("me")).data.orgStatus, "NONE");
  const invalid = await applicant.post(verify, { requestId, code: "999999" }, 422);
  assert.equal(invalid.error.code, "INVALID_CODE");
  assert.equal((await applicant.get("me")).data.orgStatus, "NONE");
  const verifyKey = randomUUID();
  const verified = { ...org, requestId, orgStatus: "EMAIL_VERIFIED" };
  assert.deepEqual((await applicant.post(verify, input, 200, verifyKey)).data, verified);
  assert.deepEqual((await applicant.post(verify, input, 200, verifyKey)).data, verified);
  const me = (await applicant.get("me")).data;
  assert.equal(me.orgStatus, "EMAIL_VERIFIED");
  assert.equal(me.organization, null);
  assert.equal(me.isOperator, false);
  await applicant.get(pending + "?limit=1&limit=2", 422);
  await applicant.post(approve(requestId), { isOperator: true }, 422);
  await applicant.put(wishlist, { ...clear, organizationId: randomUUID() }, 422);
  const id = randomUUID();
  await applicant.put(wishlist, { ...clear, itemIds: [id, id] }, 422);
  for (const user of [applicant, other]) {
    assert.equal((await user.get(pending, 403)).error.code, "FORBIDDEN");
    assert.equal((await user.post(approve(requestId), undefined, 403)).error.code, "FORBIDDEN");
    assert.equal((await user.get(wishlist, 403)).error.code, "ORG_NOT_APPROVED");
    assert.equal((await user.put(wishlist, clear, 403)).error.code, "ORG_NOT_APPROVED");
  }
  assert.equal((await other.post(simulate, undefined, 409)).error.code, "EMAIL_NOT_VERIFIED");
  const approvals = await Promise.all([randomUUID(), randomUUID()].map(k =>
    applicant.post(simulate, undefined, 200, k)));
  assert.deepEqual(approvals[0].data, approvals[1].data);
  const active = (await applicant.get("me")).data;
  assert.equal(active.orgStatus, "APPROVED");
  assert.equal(active.isOperator, false);
  assert.equal("o_" + active.organization.id, approvals[0].data.organizationId);
  assert.equal(active.organization.name, "[체험] " + org.name);
  assert.equal((await applicant.get(wishlist)).data.items.filter(item => item.selected).length, 0);
  await applicant.get(pending, 403);
  await other.get(wishlist, 403);
  assert.equal((await other.get("me")).data.orgStatus, "NONE");
});
