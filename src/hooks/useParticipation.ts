import { useEffect, useRef, useState } from "react";
import { submitAction, type Action, type RequestError, type Result } from "@/lib/api/participation";

const retryableCodes = new Set(["UNAVAILABLE", "IN_PROGRESS", "INTERNAL_ERROR", "RATE_LIMITED"]);

export function useParticipationData<T>(load: (signal: AbortSignal) => Promise<Result<T>>) {
  const [result, setResult] = useState<Result<T> | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then((value) => {
      if (!controller.signal.aborted) setResult(value);
    });
    return () => controller.abort();
  }, [load, attempt]);
  function onRetry() {
    setResult(null);
    setAttempt((current) => current + 1);
  }
  return { result, onRetry };
}

export function useParticipationWrite() {
  const inFlight = useRef(false);
  const previous = useRef<{ action: Action; key: string } | null>(null);
  const [error, setError] = useState<RequestError | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(action: Action) {
    if (inFlight.current) return;
    if (!globalThis.crypto?.randomUUID) {
      setError({ code: "UNSUPPORTED", message: "HTTPS로 위모를 열고 다시 시도해 주세요." });
      return;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const attempt = previous.current ?? { action, key: crypto.randomUUID() };
    const result = await submitAction(attempt.action, attempt.key);
    if ("error" in result) {
      previous.current = retryableCodes.has(result.error.code) ? attempt : null;
      setError(result.error);
    } else {
      previous.current = null;
    }
    inFlight.current = false;
    setBusy(false);
    return result;
  }

  return {
    busy, error, submit,
    retrying: !!error && retryableCodes.has(error.code),
    clearError: () => setError(null),
  };
}
