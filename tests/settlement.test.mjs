import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.SETTLEMENT_TEST_ORIGIN?.trim().replace(/\/$/, "");
const ids = [env.SETTLEMENT_TEST_DEPOSIT_ID, env.SETTLEMENT_TEST_DONATION_ID, env.SETTLEMENT_TEST_PROOF_ID];
const [deposit, donation, proof] = ids.map((value) => value || randomUUID());
const path = "deposits/" + deposit;
const order = "donations/" + donation;
const file = order + "/proofs/" + proof;
const item = { itemId: randomUUID(), quantity: 1 };
const quote = { quoteId: randomUUID() };

function requests(client, status) {
  return Promise.all([
    client.get(path, status), client.post(path + "/return", undefined, status),
    client.post(path + "/donation-quotes", { items: [item] }, status, null),
    client.post(path + "/donations", quote, status),
    client.get(order, status), client.get(file, status), client.get(file + "?download=true", status),
  ]);
}

test("guest requests cannot view or settle deposits or retrieve any proof", { skip: !origin }, async () => {
  for (const result of await requests(browser(origin), 401)) {
    assert.equal(result.error.code, "UNAUTHENTICATED");
  }
});

// Use IDs from an existing QA donation only. This creates an unrelated anonymous profile.
test("a different account cannot view, return or donate another participant's deposit", {
  skip: !origin || !ids.every(Boolean),
}, async () => {
  for (const id of ids) assert.match(id, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i);
  const other = browser(origin);
  await other.post("onboarding", { region: "테스트동", nickname: "S10QA" + randomUUID().slice(0, 8) }, 200);
  for (const result of await requests(other, 404)) {
    assert.equal(result.error.code, "NOT_FOUND");
    assert.equal(result.data, undefined);
  }
  await other.post(path + "/return", { amount: 100000 }, 422);
  await other.post(path + "/return", undefined, 422, null);
  await other.post(path + "/donations", { ...quote, userId: "other" }, 422);
  await other.post(path + "/donations", quote, 422, null);
  for (const items of [[], [item, item], [{ ...item, quantity: 0 }], [{ ...item, quantity: 100 }],
    [{ ...item, unitPoints: 1 }]]) {
    const result = await other.post(path + "/donation-quotes", { items }, 422, null);
    assert.equal(result.error.code, "INVALID_ITEM");
  }
  await other.get(file + "?download=1", 422);
  await other.get(file + "?download=true&download=false", 422);
  assert.equal((await other.get("me/wallet")).data.pointBalance, 0);
});
