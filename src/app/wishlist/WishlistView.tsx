import Link from "next/link";
import { points, secondary } from "@/app/ParticipationView";
import { Button } from "@/components/Button";
import type { ApiError } from "@/lib/api/onboarding";
import type { Wishlist } from "@/lib/api/organization";

type Props = {
  items: Wishlist["items"]; count: number; changed: boolean; saved: boolean;
  busy: boolean; retrying: boolean; stale: boolean; error: ApiError | null;
  onToggle: (id: string) => void; onSave: () => void; onRefresh: () => void;
};

export function WishlistItems({ items, count, disabled, onToggle }:
  Pick<Props, "items" | "count" | "onToggle"> & { disabled?: boolean }) {
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-3">
      <legend className="mb-3 text-lg font-bold">기부 물품 · {count}종 선택</legend>
      {!items.length && <p>현재 선택할 수 있는 물품이 없어요.</p>}
      {items.map(item => (
        <label key={item.id}
          className="flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border border-wemo-border px-4 py-3 has-checked:border-wemo-primary has-checked:bg-wemo-coral-50">
          <input type="checkbox" checked={item.selected}
            className="size-5 shrink-0 accent-wemo-primary" onChange={() => onToggle(item.id)} />
          <span className="grow font-bold">{item.name}</span>
          <span className="shrink-0 text-sm font-semibold text-wemo-muted">{points(item.pricePoints)}</span>
        </label>
      ))}
    </fieldset>
  );
}

export default function WishlistView({
  items, count, changed, saved, stale, busy, retrying, error, onToggle, onSave, onRefresh,
}: Props) {
  return (
    <>
      <p className="rounded-2xl bg-wemo-gradient-soft p-5 leading-relaxed">
        기관에 필요한 물품을 골라 주세요. 위시리스트를 연결한 기관팟의 참여자가 봉사 후 이 물품을 기부할 수 있어요.
      </p>
      <WishlistItems items={items} count={count} disabled={busy || retrying || stale} onToggle={onToggle} />
      {changed && !count && <p className="text-sm">모두 해제하면 해당 기관팟의 물품 기부가 중단돼요.</p>}
      {error && <p role="alert" className="text-wemo-primary">{error.message}</p>}
      {saved && <p role="status" className="font-bold text-wemo-info">위시리스트를 저장했어요.</p>}
      {stale || !items.length ? (
        <Button className="w-full" onClick={onRefresh}>최신 목록 불러오기</Button>
      ) : (
        <Button className="w-full" disabled={!changed || busy} onClick={onSave}>
          {busy ? "저장 중…" : retrying ? "다시 시도" : "위시리스트 저장하기"}
        </Button>
      )}
      <Link href="/pods/new?as=organization" className={secondary}>기관팟 만들기</Link>
    </>
  );
}
