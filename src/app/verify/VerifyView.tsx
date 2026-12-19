import { Button } from "@/components/Button";
import { input } from "../ParticipationView";

type VerifyProps = {
  name: string;
  birthDate: string;
  busy: boolean;
  retrying: boolean;
  disabled: boolean;
  error?: string;
  onNameChange: (value: string) => void;
  onDateChange: (value: string) => void;
  onSubmit: () => void;
};

export default function VerifyView({
  name, birthDate, busy, retrying, disabled, error, onNameChange, onDateChange, onSubmit,
}: VerifyProps) {
  return (
    <>
      <div className="rounded-2xl bg-wemo-gradient-soft p-5">
        <p className="font-bold">실제 개인정보는 입력하지 마세요.</p>
        <p className="mt-2 text-sm leading-relaxed">아래 가상 정보로 바로 체험할 수 있어요. 참여 연령을 확인하기 위해 한 번만 인증해요.</p>
      </div>
      <form autoComplete="off" className="space-y-5" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
        <fieldset disabled={busy || retrying} className="min-w-0 space-y-4">
          <label className="block font-semibold">
            가상 이름
            <input className={input} required value={name} maxLength={20} onChange={(event) => onNameChange(event.target.value)} />
          </label>
          <label className="block font-semibold">
            가상 생년월일
            <input type="date" className={input} required value={birthDate} onChange={(event) => onDateChange(event.target.value)} />
          </label>
        </fieldset>
        {error && <p role="alert" className="text-wemo-primary">{error}</p>}
        <Button type="submit" disabled={busy || disabled} className="w-full">
          {busy ? "확인 중…" : retrying ? "다시 시도" : "가상 정보로 인증하기"}
        </Button>
      </form>
    </>
  );
}
