/* global fetch */
import assert from "node:assert/strict";
import { env } from "node:process";
import { test } from "node:test";

// Run against an explicitly chosen local Next.js server connected to Supabase.
const origin = env.ONBOARDING_TEST_ORIGIN;
const enabled = origin && /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin);

function browser() {
  const jar = new Map();
  return async function request(input, status = 200) {
    const res = await fetch(origin + (input ? "/api/onboarding" : "/api/me"), {
      method: input ? "POST" : "GET",
      headers: {
        origin,
        "content-type": "application/json",
        cookie: Array.from(jar, ([key, value]) => key + "=" + value).join("; "),
      },
      body: JSON.stringify(input),
    });
    for (const raw of res.headers.getSetCookie()) {
      assert.ok(/HttpOnly/i.test(raw), "Session cookie must be HttpOnly");
      const pair = raw.split(";")[0];
      jar.set(pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1));
    }
    const body = await res.json();
    assert.equal(res.status, status, body.error?.code);
    assert.match(res.headers.get("cache-control") ?? "", /no-store/);
    if (status !== 200) assert.equal(jar.size, 0);
    return body.data ?? body.error;
  };
}

test("reject invalid input before creating an account", { skip: !enabled }, async () => {
  const request = browser();
  assert.equal((await request(undefined, 401)).code, "UNAUTHENTICATED");
  for (const input of [
    { region: "   " },
    { region: "성수동", pointBalance: 5000 },
    { region: "성수동", id: "other-user" },
    { region: "성수동", orgStatus: "APPROVED" },
    { region: "성수동", keywords: ["가".repeat(21)] },
  ]) {
    assert.equal((await request(input, 422)).code, "INVALID_FIELD");
  }
});

// Opt in separately: this creates two real, clearly marked anonymous test users.
test("save, retry and restore two independent profiles", {
  skip: !enabled || env.ONBOARDING_TEST_WRITE !== "1",
}, async () => {
  const first = browser();
  const second = browser();
  const me = await first({
    region: " 테스트동A ", nickname: "위모테스트A", bio: "S1 테스트",
    talents: ["사진"], keywords: ["환경", "환경"],
  });
  assert.equal(me.region, "테스트동A");
  assert.deepEqual(me.keywords, ["환경"]);
  assert.deepEqual(me.talents, ["사진"]);
  assert.equal(me.nickname, "위모테스트A");
  assert.equal(me.bio, "S1 테스트");
  const other = await second({ region: "테스트동B" });
  assert.ok(other.nickname);
  assert.notEqual(me.id, other.id);
  assert.deepEqual(other.talents, []);
  assert.equal(other.bio, "");
  const moved = { ...me, region: "테스트동C" };
  assert.deepEqual(await first({ region: moved.region }), moved);
  assert.deepEqual(await first({ region: moved.region }), moved);
  assert.deepEqual(await first(), moved);
  assert.deepEqual(await second(), other);
});
