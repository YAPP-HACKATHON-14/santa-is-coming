import { useId, useRef } from "react";
import { Button } from "@/components/Button";

type Props = {
  busy: boolean;
  changed: boolean;
  error?: string;
  onRestart: () => void;
  onRefresh: () => void;
  onClose: () => void;
};

export default function RestartView({ busy, changed, error, onRestart, onRefresh, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  return (
    <section className="border-t border-wemo-border pt-4">
      <button
        type="button" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}
        className="min-h-12 w-full rounded-2xl border border-wemo-border bg-wemo-card font-bold text-wemo-muted"
      >
        다시 체험하기
      </button>
      <dialog
        ref={dialog} aria-labelledby={titleId} aria-describedby={descriptionId}
        onCancel={event => { if (busy) event.preventDefault(); }} onClose={onClose}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl bg-wemo-card p-5 text-wemo-ink shadow-xl backdrop:bg-wemo-ink/50"
      >
        <h2 id={titleId} className="text-xl font-extrabold">위모를 처음부터 다시 체험할까요?</h2>
        <div id={descriptionId} className="my-4 space-y-3 leading-relaxed">
          <p>이 브라우저에서 현재 체험을 끝내고 새 사용자로 시작해요.</p>
          <p className="rounded-2xl bg-wemo-orange-50 p-3 text-sm">
            <strong className="mb-1 block text-wemo-primary">지금 쓰는 익명 계정은 복구할 수 없어요.</strong>
            기존 신청과 포인트 기록은 서버에 남지만 새 계정에서 볼 수 없어요.
            공개한 팟은 그대로 남아요.
          </p>
        </div>
        {error && <p role="alert" className="mb-4 text-sm font-semibold text-wemo-primary">
          {changed ? "사용 중인 계정이 바뀌었어요. 새로고침해서 현재 계정을 확인해 주세요." : error}
        </p>}
        <div className="flex gap-3">
          <button type="button" disabled={busy} onClick={() => dialog.current?.close()}
            className="min-h-12 flex-1 rounded-2xl border border-wemo-border font-bold disabled:opacity-50">
            취소
          </button>
          <Button className="flex-2 px-3" disabled={busy} onClick={changed ? onRefresh : onRestart}>
            {changed ? "새로고침" : busy ? "다시 시작하는 중…" : "다시 시작하기"}
          </Button>
        </div>
      </dialog>
    </section>
  );
}
