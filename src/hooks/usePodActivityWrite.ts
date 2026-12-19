import { useRef, useState } from "react";
import type { RequestError, Result } from "@/lib/api/participation";

const retryable = new Set(["UNAVAILABLE", "IN_PROGRESS", "INTERNAL_ERROR", "RATE_LIMITED"]);

type Write<T> = (key: string) => Promise<Result<T>>;

export function usePodActivityWrite<T>() {
  const inFlight = useRef(false);
  const previous = useRef<{ send: Write<T>; key: string } | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(send: Write<T>) {
    if (inFlight.current) return;
    if (!globalThis.crypto?.randomUUID) {
      setError({ code: "UNSUPPORTED", message: "HTTPS로 위모를 열고 다시 시도해 주세요." });
      return;
    }
    // Keep both payload and key if the response was lost after a possible commit.
    const attempt = previous.current ?? { send, key: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await attempt.send(attempt.key);
      if ("error" in result) {
        previous.current = retryable.has(result.error.code) ? attempt : null;
        setError(result.error);
        return;
      }
      previous.current = null;
      return result.data;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return { busy, error, submit, retrying: !!error && retryable.has(error.code), clearError: () => setError(null) };
}
