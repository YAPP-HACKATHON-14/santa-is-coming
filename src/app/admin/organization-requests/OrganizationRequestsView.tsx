import { secondary } from "@/app/ParticipationView";
import { Button } from "@/components/Button";
import type { ApiError } from "@/lib/api/onboarding";
import type { PendingOrg } from "@/lib/api/organization";

type Props = {
  items: PendingOrg[]; selected: string | null; error: ApiError | null;
  busy: boolean; retrying: boolean; hasMore: boolean;
  onSelect: (id: string | null) => void; onApprove: () => void;
  onMore: () => void; onRefresh: () => void;
};

export default function OrganizationRequestsView({
  items, selected, error, busy, retrying, hasMore, onSelect, onApprove, onMore, onRefresh,
}: Props) {
  return (
    <>
      <p className="text-sm leading-relaxed text-wemo-muted">
        모의 이메일 확인을 마친 신청만 보여요. 실제 소속은 인증되지 않으니 시연용 신청인지 확인한 뒤 승인해 주세요.
      </p>
      {!items.length && <p className="rounded-2xl bg-wemo-gold-50 p-5">승인을 기다리는 기관이 없어요.</p>}
      <ul className="space-y-4">
        {items.map(item => (
          <li key={item.requestId} className="space-y-2 rounded-2xl border border-wemo-border p-4">
            <h2 className="text-lg font-bold">{item.name}</h2>
            <p>{item.neighborhood} · {item.address}</p>
            <p className="text-sm text-wemo-muted">{item.email}</p>
            {selected === item.requestId ? (
              <>
                <p className="text-sm font-bold">새 기관을 만들고 신청자에게 기관 권한을 줄까요?</p>
                {error && <p role="alert" className="text-wemo-primary">{error.message}</p>}
                <div className="flex items-center gap-4">
                  <button type="button" disabled={busy || retrying} className={secondary}
                    onClick={() => onSelect(null)}>취소</button>
                  <Button disabled={busy} className="grow" onClick={onApprove}>
                    {busy ? "승인 중…" : retrying ? "다시 시도" : "승인 확정하기"}
                  </Button>
                </div>
              </>
            ) : (
              <button type="button" className={secondary} disabled={busy || retrying}
                onClick={() => onSelect(item.requestId)} aria-label={item.name + " 승인하기"}>승인하기</button>
            )}
          </li>
        ))}
      </ul>
      {hasMore && <Button className="w-full" disabled={busy || retrying} onClick={onMore}>더 보기</Button>}
      <button type="button" className={secondary} disabled={busy || retrying} onClick={onRefresh}>목록 새로고침</button>
    </>
  );
}
