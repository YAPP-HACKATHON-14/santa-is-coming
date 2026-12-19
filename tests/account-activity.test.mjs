import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.ACCOUNT_TEST_ORIGIN?.trim().replace(/\/$/, "");
const write = origin && env.ACCOUNT_TEST_WRITE === "1";
const cancellation = "pods/" + randomUUID() + "/applications/" + randomUUID();

function fields(value, names) {
  assert.deepEqual(Object.keys(value).sort(), [...names].sort());
}

function checkPublicProfile(profile, organizerType) {
  fields(profile, [
    "id", "nickname", "profileImageUrl", "organizerType", "bio", "talents",
    "activePods", "completedPods", "receivedReviews",
  ]);
  assert.equal(profile.organizerType, organizerType);
  assert.match(profile.id, organizerType === "INDIVIDUAL" ? /^u_/ : /^o_/);
  for (const pod of [...profile.activePods, ...profile.completedPods]) {
    fields(pod, ["id", "title", "startsAt"]);
    assert.doesNotMatch(pod.title, /^\[QA\d*\]\s/);
  }
  for (const review of profile.receivedReviews) {
    fields(review, ["id", "podId", "author", "targetProfileId", "body", "createdAt"]);
    fields(review.author, ["id", "nickname", "profileImageUrl"]);
    assert.match(review.author.id, /^u_/);
    assert.equal(review.targetProfileId, profile.id);
  }
}

test("guests cannot view the ledger or cancel an application", { skip: !origin }, async () => {
  const guest = browser(origin);
  assert.equal((await guest.get("me/history", 401)).error.code, "UNAUTHENTICATED");
  assert.equal((await guest.delete(cancellation, 401)).error.code, "UNAUTHENTICATED");
  for (const id of [randomUUID(), "u_" + randomUUID(), "o_" + randomUUID()]) {
    assert.equal((await guest.get("profiles/" + id, 404)).error.code, "NOT_FOUND");
  }
});

for (const kind of ["INDIVIDUAL", "ORGANIZATION"]) {
  test("expose only public fields for " + kind + " organizers", { skip: !origin }, async (t) => {
    const guest = browser(origin);
    const { data: [pod] } = await guest.get("pods?limit=1&organizerType=" + kind);
    if (!pod) return t.skip("No recruiting " + kind + " pod");
    const { data: { organizer } } = await guest.get("pods/" + pod.id);
    const path = "profiles/" + organizer.id;
    const { data: profile } = await guest.get(path);
    checkPublicProfile(profile, kind);
    assert.equal(profile.id, organizer.id);
    assert.equal(profile.nickname, organizer.nickname);
    assert.ok(profile.activePods.some(row => row.id === pod.id));
    assert.equal((await guest.get(path + "?userId=other", 422)).error.code, "INVALID_FIELD");
  });
}

// Opt in to creating one anonymous QA profile. No charges or applications.
test("separate the public card from my private account, history and cancellation", {
  skip: !write,
}, async () => {
  const me = browser(origin);
  const input = {
    region: "테스트동", nickname: "S16QA" + randomUUID().slice(0, 8),
    bio: "공개 소개 테스트", talents: ["종이접기"], keywords: ["포장"],
  };
  const { data: created } = await me.post("onboarding", input, 200);
  const { data: account } = await me.get("me");
  assert.match(account.publicId, /^u_/);
  assert.equal(account.publicId, created.publicId);
  assert.ok(account.publicId.slice(2) !== account.id);
  assert.equal(account.isOperator, false);
  const { data: card } = await browser(origin).get("profiles/" + account.publicId);
  checkPublicProfile(card, "INDIVIDUAL");
  assert.equal(card.nickname, input.nickname);
  assert.equal(card.bio, input.bio);
  assert.deepEqual(card.talents, input.talents);
  assert.ok(!JSON.stringify(card).includes(account.id));
  for (const path of ["me/history", "me/history?type=DEPOSIT_RETURN&limit=1"]) {
    const page = await me.get(path);
    assert.deepEqual(page.data, []);
    assert.equal(page.nextCursor, null);
  }
  for (const query of [
    "type=INVALID", "type=CHARGE&type=CHARGE", "userId=other", "limit=51", "cursor=" + randomUUID(),
  ]) {
    assert.equal((await me.get("me/history?" + query, 422)).error.code, "INVALID_FIELD");
  }
  assert.equal((await me.delete(cancellation, 422, null)).error.code, "INVALID_FIELD");
  assert.equal((await me.delete(cancellation + "?amount=1", 422)).error.code, "INVALID_FIELD");
  assert.equal((await me.delete(cancellation, 404)).error.code, "NOT_FOUND");
  assert.equal((await me.get("me/wallet")).data.pointBalance, 0);
});
