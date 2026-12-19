import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { env } from "node:process";
import { test } from "node:test";
import { browser } from "./session.mjs";

const origin = env.POD_CREATION_TEST_ORIGIN?.trim().replace(/\/$/, "");
const example = {
  organizerType: "INDIVIDUAL", title: "[QA] 공원 플로깅", description: "공원의 쓰레기를 함께 주워요.",
  startsAt: new Date(Date.now() + 10 * 86400000).toISOString(), neighborhood: "테스트동",
  place: "테스트 공원", minParticipants: 2,
};
const input = { brief: "성수동, 플로깅, 4명, 2시간", minParticipants: 4 };

test("guests cannot generate drafts, post or view organizer history", { skip: !origin }, async () => {
  const guest = browser(origin);
  await guest.get("me/pods", 401);
  await guest.post("pods/draft", input, 401, null);
  await guest.post("pods", example, 401);
});

// Requires a dedicated anonymous QA session. Never posts a successful registration.
// Enable the separate LIVE_AI switch to spend a single model call.
test("draft and denied registrations leave the original wallet and pod list intact", {
  skip: !origin || env.POD_CREATION_TEST_SESSION !== "1",
}, async () => {
  const user = browser(origin);
  const nickname = "S12QA" + randomUUID().slice(0, 8);
  await user.post("onboarding", { region: "테스트동", nickname }, 200);
  const before = (await user.get("me/wallet")).data;
  assert.deepEqual((await user.get("me/pods")).data, []);
  await user.get("me/pods?limit=1&limit=2", 422);
  await user.get("me/pods?userId=other", 422);
  await user.post("pods/draft", { ...input, brief: "이메일 test@example.invalid" }, 422, null);
  await user.post("pods/draft", { ...input, organizerType: "ORGANIZATION" }, 403, null);
  if (env.POD_CREATION_TEST_LIVE_AI === "1") {
    const { data } = await user.post("pods/draft", input, 200, null);
    assert.deepEqual(Object.keys(data).sort(), ["description", "title"]);
    assert.ok(data.title.trim() && data.description.trim());
  }
  await user.post("pods", example, 422, null);
  await user.post("pods", { ...example, creatorPoints: 0 }, 422);
  await user.post("pods", { ...example, maxParticipants: 1 }, 422);
  await user.post("pods", { ...example, ageLimit: { type: "RANGE", min: 28, max: 20, reason: "테스트" } }, 422);
  await user.post("pods", {
    title: example.title, description: example.description, startsAt: example.startsAt, minParticipants: 2,
    organizerType: "ORGANIZATION", targetInfo: "손님 test@example.invalid", safetyNotice: "실내", wishlistEnabled: false,
  }, 422);
  const result = await user.post("pods", example, 409);
  assert.equal(result.error.code, "NEEDS_VERIFICATION");
  assert.deepEqual((await user.get("me/pods")).data, []);
  assert.deepEqual((await user.get("me/wallet")).data, before);
});
