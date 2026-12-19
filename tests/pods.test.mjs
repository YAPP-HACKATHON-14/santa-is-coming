/* global fetch */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { URL, URLSearchParams } from "node:url";

// PODS_TEST_ORIGIN=http://localhost:3000 node --test tests/pods.test.mjs
const origin = env.PODS_TEST_ORIGIN?.trim();
const options = { skip: origin ? false : "Set PODS_TEST_ORIGIN to run public GET checks" };
const cardFields = [
  "id", "title", "startsAt", "organizerType", "neighborhood", "status", "applicantCount",
  "minParticipants", "remainingSeats", "recruitDeadline", "hasApplied",
];

function checkFields(value, fields) {
  assert.deepEqual(Object.keys(value).sort(), [...fields].sort());
}

async function get(suffix, status = 200) {
  const url = new URL("/api/pods" + suffix, origin);
  const res = await fetch(url, { method: "GET", credentials: "omit", redirect: "error" });
  assert.equal(res.status, status, url.pathname + url.search);
  assert.match(res.headers.get("cache-control") ?? "", /\bno-store\b/i);
  for (const cookie of res.headers.getSetCookie()) {
    assert.doesNotMatch(cookie, /^wimo-session[.=]/);
  }
  const body = await res.json();
  if (status !== 200) {
    checkFields(body, ["error"]);
    assert.equal(body.error.code, status === 404 ? "NOT_FOUND" : "INVALID_FIELD");
  }
  return body;
}

async function list(filters = {}) {
  const page = await get("?" + new URLSearchParams(filters));
  checkFields(page, ["data", "nextCursor"]);
  assert.ok(Array.isArray(page.data));
  const limit = filters.limit ?? 20;
  assert.ok(page.data.length <= limit);
  if (page.nextCursor !== null) {
    assert.match(page.nextCursor, /^[A-Za-z0-9_-]+$/);
    assert.equal(page.data.length, limit);
  }
  for (const pod of page.data) {
    checkFields(pod, cardFields);
    assert.equal(pod.hasApplied, false);
    assert.equal(pod.status, filters.status ?? "RECRUITING");
    if (filters.region) assert.equal(pod.neighborhood, filters.region);
    if (filters.organizerType) assert.equal(pod.organizerType, filters.organizerType);
  }
  return page;
}

test("local preview offers a screen picker, isolates the wallet and ignores saved accounts", {
  skip: env.PODS_TEST_MOCK === "1" ? options.skip : "Set PODS_TEST_MOCK=1 with a local preview server",
}, async () => {
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
  const menu = await fetch(new URL("/dev", origin), { redirect: "error" });
  assert.equal(menu.status, 200);
  assert.match(await menu.text(), /화면 미리보기/);
  const wallet = await fetch(new URL("/api/me/wallet", origin), { redirect: "error" });
  assert.equal(wallet.status, 503);
  assert.deepEqual(wallet.headers.getSetCookie(), []);
  const cards = [];
  let cursor;
  do {
    const result = await list({ limit: 6, ...(cursor ? { cursor } : {}) });
    cards.push(...result.data);
    assert.ok(cards.length <= 40);
    cursor = result.nextCursor;
  } while (cursor);
  assert.equal(cards.length, 40);
  assert.equal(new Set(cards.map((card) => card.id)).size, 40);
  for (const [region, count] of Object.entries({
    연남동: 1, 망원동: 1, 잠실동: 1, 성수동: 5, 송정동: 4, 화양동: 4, 자양동: 4,
  })) {
    const { data } = await list({ region });
    for (const type of ["INDIVIDUAL", "ORGANIZATION"]) {
      assert.equal(data.filter(pod => pod.organizerType === type).length, count, region + " " + type);
    }
  }
  const res = await fetch(new URL("/api/pods?limit=50", origin), {
    headers: { Cookie: "wimo-session=preview-test" }, redirect: "error",
  });
  assert.equal(res.status, 200);
  assert.deepEqual(res.headers.getSetCookie(), []);
  assert.deepEqual((await res.json()).data, cards);
});

test("reject invalid, repeated and unexpected query fields", options, async () => {
  for (const query of [
    "limit=0", "limit=51", "limit=1&limit=2", "region=%20", "status=UNKNOWN",
    "organizerType=UNKNOWN", "cursor=invalid", "userId=other",
  ]) {
    await get("?" + query, 422);
  }
  await get("/" + randomUUID() + "?limit=1", 422);
});

test("return 404 for malformed and missing pod IDs", options, async () => {
  await get("/bad-id", 404);
  await get("/" + randomUUID(), 404);
});

test("filter by status and return an empty page for an unknown region", options, async () => {
  await list({ status: "CONFIRMED" });
  assert.deepEqual(await list({ region: randomUUID() }), { data: [], nextCursor: null });
});

test("paginate without duplicates and reject cursors from other filters", options, async (t) => {
  const { data } = await list({ limit: 2 });
  const first = await list({ limit: 1 });
  assert.deepEqual(first.data.map((pod) => pod.id), data.slice(0, 1).map((pod) => pod.id));
  if (data.length < 2) {
    assert.equal(first.nextCursor, null);
    return t.skip("Need two recruiting pods for a second page");
  }
  assert.ok(first.nextCursor);
  const next = await list({ limit: 1, cursor: first.nextCursor });
  assert.equal(next.data[0]?.id, data[1].id);
  assert.notEqual(next.data[0].id, first.data[0].id);
  for (const filter of ["region=other", "organizerType=INDIVIDUAL", "status=CONFIRMED"]) {
    await get("?cursor=" + first.nextCursor + "&" + filter, 422);
  }
});

for (const organizerType of ["INDIVIDUAL", "ORGANIZATION"]) {
  test(`filter and expose only public ${organizerType} pod details`, options, async (t) => {
    const { data: [card] } = await list({ organizerType });
    if (!card) return t.skip(`No recruiting ${organizerType} pods`);
    const local = await list({ region: card.neighborhood, organizerType });
    assert.equal(local.data[0]?.id, card.id);

    const body = await get("/" + card.id);
    checkFields(body, ["data"]);
    const pod = body.data;
    checkFields(pod, [
      ...cardFields, "description", "organizer", "place", "ageLimit", "maxParticipants",
      "eligibility", "eligibilityReason", "depositPoints", "myApplicationId",
      "canManageAttendance", "targetInfo", "safetyNotice", "wishlistEnabled",
    ]);
    assert.equal(pod.id, card.id);
    assert.equal(pod.organizerType, organizerType);
    checkFields(pod.organizer, ["id", "nickname", "profileImageUrl"]);
    assert.match(pod.organizer.id, organizerType === "INDIVIDUAL" ? /^u_.+/ : /^o_.+/);
    const ageFields = { NONE: [], ADULT_ONLY: ["reason"], RANGE: ["min", "max", "reason"] };
    checkFields(pod.ageLimit, ["type", ...ageFields[pod.ageLimit.type]]);
    assert.equal(pod.hasApplied, false);
    assert.equal(pod.myApplicationId, null);
    assert.equal(pod.canManageAttendance, false);
    assert.equal(pod.eligibility, pod.remainingSeats === 0 ? "FULL" : "LOGIN_REQUIRED");
  });
}
