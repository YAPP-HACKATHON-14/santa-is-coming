/* global fetch */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export function browser(origin) {
  const jar = new Map();
  async function request(path, status, input, key, method) {
    const headers = { origin, cookie: Array.from(jar, ([k, v]) => k + "=" + v).join("; ") };
    if (key) headers["Idempotency-Key"] = key;
    if (input !== undefined) headers["Content-Type"] = "application/json";
    const res = await fetch(origin + "/api/" + path, {
      method, headers, redirect: "error",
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
    return { status: res.status, data: body.data, nextCursor: body.nextCursor, error: body.error };
  }
  return {
    get: (path, status = 200) => request(path, status, undefined, undefined, "GET"),
    post: (path, input, status, key = randomUUID()) => request(path, status, input, key, "POST"),
    put: (path, input, status, key = randomUUID()) => request(path, status, input, key, "PUT"),
    delete: (path, status, key = randomUUID()) => request(path, status, undefined, key, "DELETE"),
    patch: (path, input, status, key = randomUUID()) => request(path, status, input, key, "PATCH"),
  };
}
