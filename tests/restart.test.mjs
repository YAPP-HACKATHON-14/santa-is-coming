/* global fetch */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.RESTART_TEST_ORIGIN?.trim().replace(/\/$/, "");
const write = origin && env.RESTART_TEST_WRITE === "1";

async function post(path, status, headers, body) {
  const response = await fetch(origin + "/api/" + path, {
    method: "POST", headers: { origin, ...headers }, body, redirect: "error",
  });
  assert.equal(response.status, status);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/i);
  const all = response.headers.getSetCookie();
  assert.ok(!all.some(raw => raw.startsWith("wimo-session.preferences=")));
  const cookies = all.filter(raw => /^wimo-session(?:\.\d+)?=/.test(raw));
  return { body: await response.json(), cookies };
}

test("restart rejects guests and foreign origins without creating a session", { skip: !origin }, async () => {
  const guest = await post("me/restart", 401, { "X-Wimo-User": randomUUID() });
  assert.equal(guest.body.error.code, "UNAUTHENTICATED");
  assert.equal(guest.cookies.length, 0);
  const foreign = await post("me/restart", 403, { origin: "https://example.invalid" });
  assert.equal(foreign.body.error.code, "FORBIDDEN");
  assert.equal(foreign.cookies.length, 0);
});

// Creates one anonymous QA profile. Restart must preserve its public card.
test("restart checks the current visitor and expires all session chunks", { skip: !write }, async () => {
  const { body: { data: me }, cookies } = await post("onboarding", 200, {
    "Content-Type": "application/json",
  }, JSON.stringify({ region: "테스트동", nickname: "재시작QA" + randomUUID().slice(0, 8) }));
  assert.ok(cookies.length > 0);
  const pairs = cookies.map(raw => raw.split(";")[0]);
  const cookie = pairs.join("; ");
  for (const headers of [{ cookie }, { cookie, "X-Wimo-User": randomUUID() }]) {
    const stale = await post("me/restart", 409, headers);
    assert.equal(stale.body.error.code, "SESSION_CHANGED");
    assert.equal(stale.cookies.length, 0);
  }
  const headers = { cookie, "X-Wimo-User": me.id };
  assert.equal((await post("me/restart?all=true", 422, headers)).body.error.code, "INVALID_FIELD");
  assert.equal((await post("me/restart", 422, headers, "{}")).body.error.code, "INVALID_FIELD");

  pairs.push("wimo-session.99=stale");
  const result = await post("me/restart", 200, {
    ...headers, cookie: pairs.join("; ") + "; wimo-session.preferences=keep",
  });
  assert.deepEqual(result.body, { data: { restarted: true } });
  const names = entries => entries.map(item => item.split("=")[0]).sort();
  assert.deepEqual(names(result.cookies), names(pairs));
  for (const raw of result.cookies) {
    assert.ok(raw.includes("=;") && /Max-Age=0\b/i.test(raw) && /HttpOnly/i.test(raw));
  }
  const visitor = browser(origin);
  assert.equal((await visitor.get("me", 401)).error.code, "UNAUTHENTICATED");
  assert.equal((await visitor.get("profiles/" + me.publicId)).data.nickname, me.nickname);
});
