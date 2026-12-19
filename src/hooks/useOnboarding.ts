import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { safePodId } from "@/lib/api/participation";
import { saveOnboarding, type Onboarding, type OnboardingForm } from "@/lib/api/onboarding";

function splitTags(value: string) {
  return [...new Set(value.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean))];
}

export function useOnboarding() {
  const router = useRouter();
  const [step, setStep] = useState<"region" | "profile">("region");
  const [form, setForm] = useState<OnboardingForm>({
    region: "", nickname: "", bio: "", talents: "", keywords: "",
  });
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);

  function onChange(field: keyof OnboardingForm, value: string) {
    setError(null);
    setForm((current) => ({ ...current, [field]: value }));
  }

  function onBack() {
    if (submitting.current) return;
    setError(null);
    if (step === "region") router.replace("/");
    else setStep("region");
  }

  function onNext() {
    if (!form.region.trim()) {
      setError({ field: "region", message: "활동할 동네를 선택하거나 입력해 주세요." });
      return;
    }
    setError(null);
    setStep("profile");
  }

  async function onSubmit(skip: boolean) {
    if (submitting.current) return;
    const input: Onboarding = { region: form.region.trim() };
    if (!skip) {
      if (form.nickname.trim()) input.nickname = form.nickname.trim();
      if (form.bio.trim()) input.bio = form.bio.trim();
      for (const field of ["talents", "keywords"] as const) {
        const tags = splitTags(form[field]);
        if (tags.length) input[field] = tags;
      }
    }

    submitting.current = true;
    setBusy(true);
    setError(null);
    const result = await saveOnboarding(input);
    if ("error" in result) {
      if (result.error.field === "region") setStep("region");
      setError(result.error);
      setBusy(false);
      submitting.current = false;
      return;
    }
    // Start a fresh request so the server sees the new HttpOnly session cookie.
    const query = new URLSearchParams(window.location.search);
    const podId = safePodId(query.get("podId"));
    const intent = query.get("intent");
    const next = intent === "applications" || intent === "my-pods" ? "/" + intent
      : intent === "create" ? "/pods/new" : "/";
    window.location.replace(podId ? "/pods/" + podId : next);
  }

  return { step, form, error, busy, onChange, onBack, onNext, onSubmit };
}
