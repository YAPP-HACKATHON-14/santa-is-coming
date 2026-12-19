import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.ACTIVITY_TEST_ORIGIN?.trim().replace(/\/$/, "");
const podId = env.ACTIVITY_TEST_POD_ID?.trim();
const entry = { applicationId: randomUUID(), status: "ATTENDED" };
const submit = { version: 1, entries: [entry] };
const correction = { version: 2, status: "ABSENT" };

test("all six activity routes require a session", { skip: !origin }, async () => {
  const guest = browser(origin);
  const path = "pods/" + randomUUID();
  const sheet = path + "/attendance";
  const results = await Promise.all([
    guest.get(path + "/room", 401), guest.get(sheet, 401), guest.get(sheet + "/me", 401),
    guest.put(sheet, submit, 401), guest.patch(sheet + "/" + entry.applicationId, correction, 401),
    guest.post(path + "/reviews", { body: "테스트" }, 401),
  ]);
  for (const r of results) assert.equal(r.error.code, "UNAUTHENTICATED");
});

// Opt in with a test pod. The newly created QA account is neither a member nor a host.
test("a nonmember cannot read a roster, submit attendance or review a different pod", {
  skip: !origin || !podId,
}, async () => {
  assert.match(podId, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  const user = browser(origin);
  const path = "pods/" + podId;
  const sheet = path + "/attendance";
  const review = path + "/reviews";
  await user.post("onboarding", { region: "테스트동", nickname: "S79QA" + randomUUID().slice(0, 8) }, 200);
  const denied = await Promise.all([
    user.get(path + "/room", 403), user.get(sheet, 403),
    user.get(sheet + "/me", [403, 404]), user.put(sheet, submit, 403),
    user.patch(sheet + "/" + entry.applicationId, correction, 403),
    user.post(review, { body: "테스트" }, 403),
  ]);
  for (const r of denied) {
    assert.equal(r.data, undefined);
    assert.ok(["FORBIDDEN", "NOT_FOUND", "NOT_ATTENDED"].includes(r.error.code));
  }
  await user.get(sheet + "/me?userId=other", 422);
  await user.put(sheet, submit, 422, null);
  const duplicate = await user.put(sheet, { ...submit, entries: [entry, entry] }, 422);
  assert.equal(duplicate.error.code, "INVALID_ROSTER");
  await user.patch(sheet + "/" + entry.applicationId, { ...correction, applicationId: randomUUID() }, 422);
  for (const body of [" ", "가".repeat(501)]) await user.post(review, { body }, 422);
  await user.post(review, { body: "테스트", author: "other" }, 422);
});
