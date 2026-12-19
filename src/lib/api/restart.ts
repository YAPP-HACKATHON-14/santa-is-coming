import { request } from "./participation";

export function restartExperience(userId: string) {
  return request<{ restarted: true }>("/api/me/restart", {
    method: "POST",
    headers: { "X-Wimo-User": userId },
    signal: AbortSignal.timeout?.(15_000),
  });
}
