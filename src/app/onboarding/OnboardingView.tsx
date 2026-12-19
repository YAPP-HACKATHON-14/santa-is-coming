import { useState } from "react";
import { Button } from "@/components/Button";
import type { OnboardingForm } from "@/lib/api/onboarding";
import WemoHeader from "@/components/WemoHeader";

const suggestedRegions = ["성수동", "송정동", "화양동", "자양동"];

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
  "block w-full rounded-xl border border-wemo-border bg-wemo-card px-4 py-3.5 text-base font-normal transition-[border-color,box-shadow] placeholder:text-wemo-muted focus:border-wemo-blue-500 focus:ring-2 focus:ring-wemo-blue-100 focus:outline-none aria-invalid:border-wemo-coral-600 aria-invalid:focus:ring-wemo-coral-100";

const profileFields = ["nickname", "bio", "talents", "keywords"] as const;
const talentSuggestions = ["사진 촬영", "손뜨개", "요리", "글쓰기", "디자인", "악기 연주"] as const;
const interestSuggestions = ["환경", "유기동물", "어르신", "아동", "지역 돌봄", "문화예술"] as const;
const progressColors = [
  "bg-wemo-blue-600",
  "bg-wemo-blue-600",
  "bg-wemo-gold-500",
  "bg-wemo-orange-500",
  "bg-wemo-coral-500",
] as const;
const profileCopy = [
  { title: "닉네임을 정해 주세요", description: "이웃에게 보여 줄 이름을 적어 주세요." },
  { title: "나를 한마디로 소개해요", description: "이웃에게 전하고 싶은 이야기를 들려주세요." },
  { title: "나눌 수 있는 재능이 있나요?", description: "작은 재능도 이웃에게 큰 힘이 돼요." },
  { title: "관심 있는 활동은 무엇인가요?", description: "마음이 가는 봉사 주제를 알려주세요." },
] as const;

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
  const [profileIndex, setProfileIndex] = useState(0);
  const errorIndex = profileFields.findIndex((item) => item === error?.field);
  const activeIndex = !isRegion && errorIndex >= 0 ? errorIndex : profileIndex;
  const field = profileFields[activeIndex];
  const tagField = field === "talents" || field === "keywords" ? field : null;
  const progressStep = isRegion ? 1 : activeIndex + 2;

  function toggleSuggestion(target: "talents" | "keywords", suggestion: string) {
    const tags = form[target].split(/[,，]/).map((tag) => tag.trim()).filter(Boolean);
    const next = tags.includes(suggestion)
      ? tags.filter((tag) => tag !== suggestion)
      : [...tags, suggestion];
    onChange(target, next.join(", "));
  }

  function handleBack() {
    if (busy) return;
    if (!isRegion && activeIndex > 0) {
      if (error) onChange(field, form[field]);
      setProfileIndex(activeIndex - 1);
      return;
    }
    setProfileIndex(0);
    onBack();
  }

  function handleNext() {
    if (isRegion) {
      setProfileIndex(0);
      onNext();
    } else if (activeIndex < profileFields.length - 1) {
      if (error) onChange(field, form[field]);
      setProfileIndex(activeIndex + 1);
    } else {
      onSubmit(false);
    }
  }

  function handleSkip() {
    if (activeIndex === 0) onSubmit(true);
    else if (activeIndex < profileFields.length - 1) {
      if (error) onChange(field, form[field]);
      setProfileIndex(activeIndex + 1);
    } else onSubmit(false);
  }

  function inputProps(field: keyof OnboardingForm) {
    return {
      name: field,
      value: form[field],
      onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        if (error?.field === field && !isRegion) setProfileIndex(activeIndex);
        onChange(field, event.target.value);
      },
      className: inputStyle,
      "aria-invalid": error?.field === field,
      "aria-describedby": error?.field === field ? "onboarding-error" : undefined,
    };
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-white text-wemo-ink">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[28rem]"
        style={{
          backgroundImage:
            "radial-gradient(ellipse 85% 60% at 50% 0%, var(--color-wemo-blue-100), transparent 85%)",
        }}
      />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pt-4 pb-6 sm:pt-10">
        <WemoHeader onBack={handleBack} backDisabled={busy} />
        <div
          role="progressbar"
          aria-label="온보딩 진행"
          aria-valuemin={0}
          aria-valuemax={progressColors.length}
          aria-valuenow={progressStep}
          className="mt-6 flex gap-2"
        >
          {progressColors.map((color, index) => (
            <span
              key={index}
              aria-hidden="true"
              className={`h-1.5 flex-1 rounded-full transition-colors duration-300 motion-reduce:transition-none ${index < progressStep ? color : "bg-wemo-blue-100"}`}
            />
          ))}
        </div>
        <div aria-live="polite" className="mt-16 break-keep sm:mt-20">
          <h1 className="text-[1.8rem] leading-tight font-bold tracking-tight">
            {isRegion ? "어느 동네에서 봉사할까요?" : profileCopy[activeIndex].title}
          </h1>
          <p className="mt-3 text-[0.95rem] text-wemo-muted">
            {isRegion
              ? "활동할 동네를 입력하거나 아래에서 골라 주세요."
              : profileCopy[activeIndex].description}
          </p>
        </div>

        <form
          method="post"
          noValidate
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            handleNext();
          }}
          className="mt-10 flex flex-1 flex-col"
        >
          <fieldset disabled={busy} className="min-w-0 space-y-5 text-sm font-semibold">
            {isRegion ? (
              <>
                <div>
                  <label className="block">
                    <span className="sr-only">활동 동네</span>
                    <span className="relative block">
                      <svg aria-hidden="true" className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-wemo-muted" viewBox="0 0 24 24" fill="none">
                        <circle cx="10.5" cy="10.5" r="6.5" stroke="currentColor" strokeWidth="2" />
                        <path d="m16 16 5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                      </svg>
                      <input {...inputProps("region")} className={`${inputStyle} pl-12`} placeholder="동네 이름을 입력해 주세요" required maxLength={40} />
                    </span>
                  </label>
                  <button
                    type="button"
                    className="ml-auto block min-h-11 cursor-pointer rounded text-sm font-semibold text-wemo-orange-700 focus-visible:outline-2 focus-visible:outline-wemo-orange-600"
                    onClick={() => onChange("region", "성수동")}
                  >
                    성수동으로 설정하기
                  </button>
                </div>
                <div>
                  <p className="mb-2 text-sm font-bold">이 동네는 어때요?</p>
                  <div className="overflow-hidden rounded-2xl border border-wemo-border divide-y divide-wemo-border">
                    {suggestedRegions.map((region) => (
                      <button
                        key={region}
                        type="button"
                        aria-pressed={form.region === region}
                        onClick={() => onChange("region", region)}
                        className="flex min-h-14 w-full items-center gap-3 bg-white px-4 text-left text-base font-medium hover:bg-wemo-orange-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-wemo-orange-600 aria-pressed:bg-wemo-orange-50"
                      >
                        <svg aria-hidden="true" className="size-5 shrink-0 text-wemo-orange-500" viewBox="0 0 24 24" fill="none">
                          <path d="M12 21s7-6.1 7-12a7 7 0 1 0-14 0c0 5.9 7 12 7 12Z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                          <circle cx="12" cy="9" r="2.2" stroke="currentColor" strokeWidth="1.8" />
                        </svg>
                        <span>{region}</span>
                        {form.region === region && <span className="ml-auto text-sm font-bold text-wemo-orange-700">선택됨</span>}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div key={field}>
                <label className="block">
                  <span className="sr-only">
                    {field === "nickname" ? "닉네임" : field === "bio" ? "자기소개" : field === "talents" ? "나눌 수 있는 재능" : "관심 키워드"}
                  </span>
                  {field === "bio" ? (
                    <textarea {...inputProps("bio")} maxLength={200} rows={3} placeholder="이웃과 함께할 첫 봉사를 기대하고 있어요." />
                  ) : field === "nickname" ? (
                    <input {...inputProps("nickname")} maxLength={20} placeholder="닉네임을 입력해 주세요" />
                  ) : field === "talents" ? (
                    <input {...inputProps("talents")} placeholder="예) 사진 촬영, 손뜨개" />
                  ) : (
                    <input {...inputProps("keywords")} placeholder="예) 환경, 유기동물" />
                  )}
                </label>
                {tagField && (
                  <>
                    <p className="mt-3 break-keep text-sm font-normal text-wemo-muted">
                      직접 입력하거나 아래에서 골라 주세요. 쉼표로 구분해 10개까지, 한 항목은 20자 이내예요.
                    </p>
                    <div role="group" aria-label={tagField === "talents" ? "추천 재능" : "추천 관심 활동"} className="mt-5 flex flex-wrap gap-2">
                      {(tagField === "talents" ? talentSuggestions : interestSuggestions).map((suggestion) => {
                        const selected = form[tagField].split(/[,，]/).some((tag) => tag.trim() === suggestion);
                        return (
                          <button
                            key={suggestion}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleSuggestion(tagField, suggestion)}
                            className={`min-h-10 rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-wemo-orange-600 ${selected ? "border-wemo-orange-500 bg-wemo-orange-50 text-wemo-orange-800" : "border-wemo-border bg-white text-wemo-muted hover:border-wemo-orange-300 hover:text-wemo-ink"}`}
                          >
                            {suggestion}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </fieldset>
          {error && (
            <p id="onboarding-error" role="alert" className="mt-4 text-sm font-medium text-wemo-coral-700">
              {error.message}
            </p>
          )}
          <div className="mt-auto pt-10">
            <Button disabled={busy} type="submit" className="w-full">
              {busy ? "저장 중…" : !isRegion && activeIndex === profileFields.length - 1 ? "완료" : "다음"}
            </Button>
            {!isRegion && (
              <button
                type="button"
                disabled={busy}
                onClick={handleSkip}
                className="mt-1 w-full py-3 text-sm font-semibold text-wemo-muted underline underline-offset-4 disabled:opacity-60"
              >
                {activeIndex === 0 ? "프로필 건너뛰기" : "건너뛰기"}
              </button>
            )}
          </div>
        </form>
      </div>
    </main>
  );
}
