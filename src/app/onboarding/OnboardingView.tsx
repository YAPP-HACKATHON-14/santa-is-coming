import Image from "next/image";
import type { OnboardingForm } from "@/lib/api/onboarding";

type OnboardingViewProps = {
  step: "region" | "profile";
  form: OnboardingForm;
  busy: boolean;
  error: { message: string; field?: string } | null;
  onChange: (field: keyof OnboardingForm, value: string) => void;
  onNext: () => void;
  onBack: () => void;
  onSubmit: (skip: boolean) => void;
};

const inputStyle =
  "mt-2 block w-full rounded-xl border border-wemo-border bg-wemo-card px-4 py-3 text-base font-normal placeholder:text-wemo-muted focus:border-wemo-primary focus:ring-2 focus:ring-wemo-primary/20 focus:outline-none aria-invalid:border-wemo-primary";

export default function OnboardingView({
  step,
  form,
  busy,
  error,
  onChange,
  onNext,
  onBack,
  onSubmit,
}: OnboardingViewProps) {
  const isRegion = step === "region";

  function inputProps(field: keyof OnboardingForm) {
    return {
      name: field,
      value: form[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
        onChange(field, event.target.value),
      className: inputStyle,
      "aria-invalid": error?.field === field,
      "aria-describedby": error?.field === field ? "onboarding-error" : undefined,
    };
  }

  return (
    <main className="min-h-dvh bg-wemo-surface text-wemo-ink">
      <div className="mx-auto max-w-md px-6 pt-5 pb-10 sm:pt-12">
        <header className="flex items-center justify-between">
          <button
            type="button"
            disabled={busy}
            onClick={onBack}
            aria-label="뒤로 가기"
            className="-ml-3 grid size-11 place-items-center rounded-full hover:bg-wemo-coral-50"
          >
            <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="m15 5-7 7 7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <span className="flex items-center gap-1.5 text-xl font-black">
            <Image src="/wemo_logo.svg" alt="" width={36} height={36} />
            위모
          </span>
          <span className="w-8 text-right text-sm font-semibold tabular-nums">
            {isRegion ? 1 : 2} / 2
          </span>
        </header>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          <div className="h-1 flex-1 rounded-full bg-wemo-gradient-brand" />
          <div className={`h-1 flex-1 rounded-full ${isRegion ? "bg-wemo-border" : "bg-wemo-primary"}`} />
        </div>
        <div aria-live="polite" className="mt-9 break-keep">
          <h1 className="text-[1.65rem] leading-tight font-bold tracking-tight">
            {isRegion ? "어느 동네에서 봉사할까요?" : "이웃에게 나를 소개해요"}
          </h1>
          <p className="mt-2 text-[0.95rem] text-wemo-muted">
            {isRegion
              ? "활동할 동네를 입력하거나 아래에서 골라 주세요."
              : "모두 선택 항목이에요. 동네만 저장해도 돼요."}
          </p>
        </div>

        <form
          method="post"
          noValidate
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            if (isRegion) onNext();
            else onSubmit(false);
          }}
          className="mt-8"
        >
          <fieldset disabled={busy} className="min-w-0 space-y-5 text-sm font-semibold">
            {isRegion ? (
              <>
                <label className="block">
                  활동 동네
                  <input {...inputProps("region")} placeholder="예) 성수동" required maxLength={40} />
                </label>
                <div className="grid grid-cols-2 gap-2 min-[360px]:grid-cols-4">
                  {["성수동", "연남동", "망원동", "잠실동"].map((region) => (
                    <button
                      key={region}
                      type="button"
                      aria-pressed={form.region === region}
                      onClick={() => onChange("region", region)}
                      className="min-h-11 rounded-full border border-wemo-border hover:bg-wemo-coral-50 aria-pressed:border-wemo-primary aria-pressed:bg-wemo-coral-100 aria-pressed:text-wemo-primary"
                    >
                      {region}
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <label className="block">
                  닉네임
                  <input {...inputProps("nickname")} maxLength={20} placeholder="비워 두면 자동으로 지어 드려요" />
                </label>
                <label className="block">
                  자기소개
                  <textarea {...inputProps("bio")} maxLength={200} rows={2} placeholder="이웃과 함께할 첫 봉사를 기대하고 있어요." />
                </label>
                <label className="block">
                  나눌 수 있는 재능
                  <input {...inputProps("talents")} placeholder="예) 사진 촬영, 손뜨개" />
                </label>
                <label className="block">
                  관심 키워드
                  <input {...inputProps("keywords")} placeholder="예) 환경, 유기동물" />
                </label>
                <p className="-mt-3 break-keep text-sm font-normal text-wemo-muted">
                  재능과 관심사는 쉼표로 구분해 각각 10개까지 적어 주세요. 한 항목은 20자 이내예요.
                </p>
              </>
            )}
          </fieldset>
          {error && (
            <p id="onboarding-error" role="alert" className="mt-4 text-sm font-medium text-wemo-primary">
              {error.message}
            </p>
          )}
          <button
            disabled={busy}
            type="submit"
            className="mt-8 w-full rounded-xl bg-wemo-gradient-action py-4 font-bold text-wemo-on-primary hover:brightness-95 disabled:opacity-60"
          >
            {busy ? "저장 중…" : isRegion ? "다음" : "완료"}
          </button>
          {!isRegion && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onSubmit(true)}
              className="mt-1 w-full py-3 text-sm font-semibold text-wemo-muted underline underline-offset-4 disabled:opacity-60"
            >
              건너뛰기
            </button>
          )}
        </form>
      </div>
    </main>
  );
}
