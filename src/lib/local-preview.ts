import "server-only";

import { headers } from "next/headers";

export async function isLocalPodPreview() {
  if (process.env.NODE_ENV !== "development" || process.env.USE_MOCK_DATA !== "true" || process.env.VERCEL) {
    return false;
  }
  const host = (await headers()).get("host") ?? "";
  return /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}
