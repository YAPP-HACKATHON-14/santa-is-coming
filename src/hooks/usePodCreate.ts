import { useEffect, useRef, useState } from "react";
import { isBrowserPreview } from "@/lib/api/app-fetch";
import { getMe, type Me } from "@/lib/api/onboarding";
import { getWallet, type RequestError, type Result, type Wallet } from "@/lib/api/participation";
import { createPod, generateDraft, type CreatePod, type Draft } from "@/lib/api/pod-creation";
import type { Organizer, PodDetail } from "@/lib/api/pods";

type Age = PodDetail["ageLimit"];
export type CreateForm = Draft & {
  organizerType: Organizer; brief: string; neighborhood: string; place: string;
  date: string; time: string; minimum: string; maximum: string;
  targetInfo: string; safetyNotice: string; wishlistEnabled: boolean;
  ageType: Age["type"]; minAge: string; maxAge: string; reason: string;
};

type Saved = { form: CreateForm; pendingKey: string | null };
export type Creator = Saved & { me: Me; wallet: Wallet; storageKey: string; firstDate: string };
const leadTime = 5 * 24 * 60 * 60 * 1000;
const retryable = new Set(["UNAVAILABLE", "IN_PROGRESS", "INTERNAL_ERROR", "RATE_LIMITED"]);

function restore(storageKey: string, me: Me): Saved {
  const form: CreateForm = {
    organizerType: "INDIVIDUAL", brief: "", title: "", description: "",
    neighborhood: me.region, place: "", date: "", time: "10:00", minimum: "", maximum: "",
    targetInfo: "", safetyNotice: "", wishlistEnabled: false,
    ageType: "NONE", minAge: "", maxAge: "", reason: "",
  };
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "null");
    if (saved?.form && Object.entries(form).every(([k, v]) => typeof saved.form[k] === typeof v)
      && ["INDIVIDUAL", "ORGANIZATION"].includes(saved.form.organizerType)
      && ["NONE", "ADULT_ONLY", "RANGE"].includes(saved.form.ageType)
      && (saved.form.organizerType !== "ORGANIZATION" || (me.orgStatus === "APPROVED" && me.organization))
      && (saved.pendingKey === null || typeof saved.pendingKey === "string")
      && (!saved.pendingKey || saved.form.ageType !== "RANGE" || (saved.form.minAge && saved.form.maxAge))) return saved;
  } catch {
    // Storage may be disabled. The editor still works in memory.
  }
  return { form, pendingKey: null };
}

function persist(key: string, saved: Saved | null) {
  try {
    if (saved) sessionStorage.setItem(key, JSON.stringify(saved));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export async function loadCreator(signal: AbortSignal): Promise<Result<Creator>> {
  const [profile, wallet] = await Promise.all([getMe(signal), getWallet(signal)]);
  if ("error" in profile) return profile;
  if ("error" in wallet) return wallet;
  const me = profile.data;
  const storageKey = "wimo:create:v1:" + me.id + ":" + (me.organization?.id ?? "");
  const firstDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Seoul" }).format(Date.now() + leadTime);
  const saved = restore(storageKey, me);
  // The query selects the initial tab only. Existing pending submissions keep their original payload.
  if (new URLSearchParams(window.location.search).get("as") === "organization"
    && me.orgStatus === "APPROVED" && me.organization && !saved.pendingKey) {
    saved.form.organizerType = "ORGANIZATION";
  }
  return { data: { me, wallet: wallet.data, storageKey, firstDate, ...saved } };
}

function registration(form: CreateForm, startsAt: string): CreatePod {
  const reason = form.reason.trim();
  const ageLimit: Age = form.ageType === "RANGE"
    ? { type: "RANGE", min: Number(form.minAge), max: Number(form.maxAge), reason }
    : form.ageType === "ADULT_ONLY" ? { type: "ADULT_ONLY", reason } : { type: "NONE" };
  const common = {
    title: form.title.trim(), description: form.description.trim(), startsAt, ageLimit,
    minParticipants: Number(form.minimum), ...(form.maximum && { maxParticipants: Number(form.maximum) }),
  };
  return form.organizerType === "INDIVIDUAL"
    ? { ...common, organizerType: "INDIVIDUAL", neighborhood: form.neighborhood.trim(), place: form.place.trim() }
    : { ...common, organizerType: "ORGANIZATION", targetInfo: form.targetInfo.trim(),
        safetyNotice: form.safetyNotice.trim(), wishlistEnabled: form.wishlistEnabled };
}

function integerInRange(raw: string, min: number, max: number) {
  const value = Number(raw);
  return raw.trim() !== "" && Number.isInteger(value) && value >= min && value <= max;
}

function registrationIssue(form: CreateForm, cutoff: number, now: number) {
  if (!form.title.trim() || !form.description.trim()) return "제목과 활동 소개를 입력해 주세요.";
  if (form.organizerType === "INDIVIDUAL") {
    if (!form.neighborhood.trim() || !form.place.trim()) return "활동 동네와 모임 장소를 입력해 주세요.";
  } else if (!form.targetInfo.trim() || !form.safetyNotice.trim()) {
    return "봉사 대상과 안전 안내를 입력해 주세요.";
  }
  if (!Number.isFinite(cutoff)) return "봉사 날짜와 시작 시간을 선택해 주세요.";
  if (cutoff <= now) return "모집은 봉사 5일 전에 마감돼요. 더 늦은 일시를 골라 주세요.";
  if (!integerInRange(form.minimum, 1, 1000)) return "최소 인원을 1~1,000명 사이로 입력해 주세요.";
  if (form.maximum && !integerInRange(form.maximum, Number(form.minimum), 1000)) {
    return "최대 인원은 최소 인원 이상, 1,000명 이하로 입력해 주세요.";
  }
  if (form.ageType === "RANGE" && (!integerInRange(form.minAge, 0, 120)
    || !integerInRange(form.maxAge, Number(form.minAge), 120))) {
    return "나이는 0~120세 사이로, 최소 나이부터 순서대로 입력해 주세요.";
  }
  if (form.ageType !== "NONE" && !form.reason.trim()) return "연령 제한 사유를 입력해 주세요.";
  return null;
}

export function usePodCreate({ me, wallet, storageKey, firstDate, form: initial, pendingKey }: Creator) {
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState<"generate" | "submit" | null>(null);
  const [retryKey, setRetryKey] = useState(pendingKey);
  const [error, setError] = useState<RequestError | null>(null);
  const [draftError, setDraftError] = useState<RequestError | null>(null);
  const [previous, setPrevious] = useState<Draft | null>(null);
  const lock = useRef(false);
  const generation = useRef<AbortController | null>(null);
  useEffect(() => () => generation.current?.abort(), []);

  const organization = me.orgStatus === "APPROVED" ? me.organization : null;
  const individual = form.organizerType === "INDIVIDUAL";
  const deposit = individual ? wallet.creatorDepositPoints : 0;
  const balance = wallet.pointBalance;
  const shortfall = error?.shortfallPoints ?? Math.max(0, deposit - balance);
  const startsAt = form.date + "T" + form.time + ":00+09:00";
  const cutoff = Date.parse(startsAt) - leadTime;
  const deadline = Number.isFinite(cutoff) ? new Date(cutoff).toISOString() : null;
  const next = !individual || retryKey ? null
    : !me.identityVerified || error?.code === "NEEDS_VERIFICATION" ? "verify"
    : shortfall > 0 || error?.code === "INSUFFICIENT_POINTS" ? "wallet" : null;

  // Expire a valid form if the recruitment deadline passes while the editor is open.
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!Number.isFinite(cutoff) || cutoff <= now) return;
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(cutoff - Date.now(), 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [cutoff, now]);
  const issue = retryKey ? null : registrationIssue(form, cutoff, now);
  const canCreate = !busy && !next && !issue && (individual || !!organization);

  function onChange(patch: Partial<CreateForm>) {
    if (lock.current || retryKey) return;
    setForm({ ...form, ...patch });
    setError(null);
    setDraftError(null);
    if ("title" in patch || "description" in patch || "organizerType" in patch) setPrevious(null);
  }

  async function onGenerate() {
    if (lock.current || retryKey || !form.brief.trim() || (!individual && !organization)) return;
    const minimum = Number(form.minimum);
    if (form.minimum && !integerInRange(form.minimum, 1, 1000)) {
      setDraftError({ code: "INVALID_FIELD", message: "최소 인원을 1~1,000명 사이로 적어 주세요." });
      return;
    }
    lock.current = true;
    setBusy("generate");
    setError(null);
    setDraftError(null);
    const controller = new AbortController();
    generation.current = controller;
    const result = await generateDraft({
      organizerType: form.organizerType, brief: form.brief.trim(),
      ...(form.minimum && { minParticipants: minimum }),
      ...(!individual && form.targetInfo.trim() && { targetInfo: form.targetInfo.trim() }),
      ...(!individual && form.safetyNotice.trim() && { safetyNotice: form.safetyNotice.trim() }),
    }, controller.signal);
    if (controller.signal.aborted) return;
    if ("error" in result) setDraftError(result.error);
    else {
      setPrevious({ title: form.title, description: form.description });
      setForm({ ...form, title: result.data.title, description: result.data.description });
    }
    lock.current = false;
    setBusy(null);
  }

  function invalid(message: string) {
    setError({ code: "INVALID_FIELD", message });
  }

  async function onSubmit() {
    if (lock.current || (!individual && !organization)) return;
    if (next) {
      if (!persist(storageKey, { form, pendingKey: null })) {
        invalid("작성 내용을 보관할 수 없어요. 브라우저의 사이트 저장을 허용해 주세요.");
        return;
      }
      window.location.replace("/" + next + "?intent=create");
      return;
    }
    if (!retryKey) {
      const problem = registrationIssue(form, cutoff, Date.now());
      if (problem) return invalid(problem);
      if (!globalThis.crypto?.randomUUID) return invalid("HTTPS로 위모를 열고 다시 시도해 주세요.");
    }
    // A lost response may already have moved points. Replay only the original submission.
    const key = retryKey ?? crypto.randomUUID();
    lock.current = true;
    setBusy("submit");
    setError(null);
    persist(storageKey, { form, pendingKey: key });
    const result = await createPod(registration(form, startsAt), key);
    if ("data" in result) {
      persist(storageKey, null);
      window.location.replace("/pods/" + encodeURIComponent(result.data.pod.id));
      return;
    }
    const retry = retryable.has(result.error.code) ? key : null;
    setRetryKey(retry);
    persist(storageKey, retry ? { form, pendingKey: retry } : null);
    setError(result.error);
    lock.current = false;
    setBusy(null);
  }

  return {
    form, organization, firstDate, deadline, deposit, balance, shortfall, next, preview: isBrowserPreview(),
    busy, canCreate, issue, retrying: !!retryKey, error, draftError, previous, onChange, onGenerate, onSubmit,
  };
}
