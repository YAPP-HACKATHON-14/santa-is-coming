/* global fetch */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { isDeepStrictEqual } from "node:util";

const origin = env.PARTICIPATION_TEST_ORIGIN?.trim().replace(/\/$/, "");
const podId = env.PARTICIPATION_TEST_POD_ID?.trim();
const write = origin && env.PARTICIPATION_TEST_WRITE === "1" && podId;
const identity = { name: "모의이웃", birthDate: "1999-01-01" };
const charge = { amountWon: 20000 };

function browser() {
  const jar = new Map();
  async function request(path, status, input, key) {
    const headers = { origin, cookie: Array.from(jar, ([k, v]) => k + "=" + v).join("; ") };
    if (key) headers["Idempotency-Key"] = key;
    if (input !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(origin + "/api/" + path, {
      method: key ? "POST" : "GET", headers, redirect: "error",
      // Applications are POSTs without a body, including on retries.
      body: input === undefined ? undefined : JSON.stringify(input),
    });
    for (const raw of res.headers.getSetCookie()) {
      const pair = raw.split(";")[0];
      const name = pair.slice(0, pair.indexOf("="));
      if (name !== "wimo-session" && !name.startsWith("wimo-session.")) continue;
      assert.ok(/HttpOnly/i.test(raw), "Expected an HttpOnly session");
      const value = pair.slice(pair.indexOf("=") + 1);
      if (value) jar.set(name, value);
      else jar.delete(name);
    }
    assert.match(res.headers.get("cache-control") ?? "", /no-store/i);
    const body = await res.json();
    assert.ok([status].flat().includes(res.status), path + " returned " + res.status + " " + (body.error?.code ?? ""));
    if (res.ok) assert.ok(body.data != null);
    else assert.ok(body.error?.code);
    return { status: res.status, data: body.data, error: body.error };
  }
  return {
    get: (path, status = 200) => request(path, status),
    post: (path, input, status, key = randomUUID()) => request(path, status, input, key),
  };
}

test("reject requests without a session and invalid profile fields", { skip: !origin }, async () => {
  const guest = browser();
  for (const path of ["me/wallet", "me/applications"]) {
    assert.equal((await guest.get(path, 401)).error.code, "UNAUTHENTICATED");
  }
  for (const [path, input] of [
    ["me/identity", identity], ["me/charges", charge], ["me/refund-requests", { points: 100 }],
    ["pods/" + randomUUID() + "/applications", undefined],
  ]) {
    assert.equal((await guest.post(path, input, 401)).error.code, "UNAUTHENTICATED");
  }
  assert.equal((await guest.get("me?userId=other", 422)).error.code, "INVALID_FIELD");
});

async function prepareParticipant() {
  const client = browser();
  const nickname = "S46QA" + randomUUID().slice(0, 8);
  const { data: me } = await client.post("onboarding", { region: "테스트동", nickname }, 200);
  assert.equal(me.nickname, nickname);
  assert.equal(me.identityVerified, false);
  const verifyKey = randomUUID();
  for (let i = 0; i < 2; i++) {
    const verified = await client.post("me/identity", identity, 200, verifyKey);
    assert.equal(verified.data.identityVerified, true);
  }
  const changed = await client.post("me/identity", { ...identity, birthDate: "1998-01-01" }, 409, verifyKey);
  assert.equal(changed.error.code, "KEY_REUSED");

  const chargeKey = randomUUID();
  const paid = await client.post("me/charges", charge, 201, chargeKey);
  const retry = await client.post("me/charges", charge, 201, chargeKey);
  assert.ok(isDeepStrictEqual(retry.data, paid.data), "Charge replay changed");
  assert.equal(paid.data.creditedPoints, 20000);
  assert.equal(paid.data.pointBalance, 20000);
  const refund = await client.post("me/refund-requests", { points: 100 }, 201);
  assert.equal(refund.data.status, "REQUESTED");
  assert.equal(refund.data.points, 100);
  assert.equal((await client.get("me/wallet")).data.pointBalance, 20000);
  return { client, userId: me.id, key: randomUUID() };
}

// Opt in only with a fresh, dedicated one-seat pod. Creates two anonymous QA accounts.
test("only one participant holds the last seat and retries never debit twice", {
  skip: !write,
}, async () => {
  assert.match(podId, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  const path = "pods/" + podId;
  const apply = path + "/applications";
  const { data: pod } = await browser().get(path);
  assert.equal(pod.maxParticipants, 1);
  assert.equal(pod.remainingSeats, 1);
  assert.equal(pod.depositPoints, 20000);
  assert.equal(pod.ageLimit.type, "NONE");
  assert.equal(pod.eligibility, "LOGIN_REQUIRED");

  const participants = await Promise.all([prepareParticipant(), prepareParticipant()]);
  assert.ok(participants[0].userId && participants[1].userId && participants[0].userId !== participants[1].userId);
  const first = participants[0].client;
  assert.equal((await first.post(apply, { amount: 1 }, 422)).error.code, "INVALID_FIELD");
  assert.equal((await first.post("me/charges", { amountWon: -1 }, 422)).error.code, "INVALID_FIELD");

  const results = await Promise.all(participants.map(({ client, key }) =>
    client.post(apply, undefined, [201, 409], key)));
  assert.deepEqual(results.map((result) => result.status).sort(), [201, 409]);
  const winner = results.findIndex((result) => result.status === 201);
  const success = results[winner].data;
  assert.equal(results[1 - winner].error.code, "POD_FULL");
  assert.equal(success.applicantCount, 1);
  assert.equal(success.remainingSeats, 0);
  assert.equal(success.pointBalance, 0);
  assert.ok(success.applicationId && success.depositId);
  const { client, key } = participants[winner];
  const replay = await client.post(apply, undefined, 201, key);
  assert.ok(isDeepStrictEqual(replay.data, success), "Application replay changed");
  assert.equal((await client.post(apply, undefined, 409)).error.code, "ALREADY_APPLIED");

  for (const [i, participant] of participants.entries()) {
    const won = i === winner;
    const { data: wallet } = await participant.client.get("me/wallet");
    const { data: history } = await participant.client.get("me/applications");
    const { data: detail } = await participant.client.get(path);
    const visible = JSON.stringify([wallet, history, detail, results[i]]);
    assert.ok(!visible.includes(participants[1 - i].userId), "Another account ID was exposed");
    assert.equal(wallet.pointBalance, won ? 0 : 20000);
    assert.equal(wallet.heldPoints, won ? 20000 : 0);
    assert.equal(detail.hasApplied, won);
    assert.equal(detail.canManageAttendance, false);
    assert.equal(history.length, won ? 1 : 0);
    if (won) {
      assert.equal(detail.myApplicationId, success.applicationId);
      assert.equal(history[0].applicationId, success.applicationId);
      assert.equal(history[0].deposit.id, success.depositId);
      assert.equal(history[0].deposit.status, "HELD");
    } else {
      assert.equal(detail.myApplicationId, null);
      assert.ok(!visible.includes(success.applicationId) && !visible.includes(success.depositId));
    }
  }
});
