"use client";

import { useRef, useState } from "react";
import { restartExperience } from "@/lib/api/restart";
import type { RequestError } from "@/lib/api/participation";
import RestartView from "./RestartView";

function clearDrafts(userId: string) {
  try {
    const ownDraft = "wimo:create:v1:" + userId + ":";
    // S12 drafts are scoped by account. S10 quantities are scoped by deposit in this tab.
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (key && (key.startsWith(ownDraft) || /^wemo:donate:[a-zA-Z0-9_-]{1,100}$/.test(key))) {
        sessionStorage.removeItem(key);
      }
    }
  } catch {
    // Storage can be disabled. The session has already ended.
  }
}

export default function RestartClient({ userId }: { userId: string }) {
  const inFlight = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<RequestError | null>(null);
  const changed = error?.code === "SESSION_CHANGED";

  async function onRestart() {
    if (inFlight.current || changed) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const result = await restartExperience(userId);
    if (("data" in result && result.data.restarted === true)
      || ("error" in result && result.error.code === "UNAUTHENTICATED")) {
      clearDrafts(userId);
      window.location.replace("/");
      return;
    }
    setError("error" in result ? result.error : {
      code: "UNAVAILABLE", message: "다시 시작하지 못했어요. 잠시 후 다시 시도해 주세요.",
    });
    inFlight.current = false;
    setBusy(false);
  }

  return (
    <RestartView
      busy={busy} changed={changed} error={error?.message}
      onRestart={onRestart} onRefresh={() => window.location.reload()}
      onClose={() => { if (!changed) setError(null); }}
    />
  );
}
