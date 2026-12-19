import Link from "next/link";
import { secondary } from "@/app/ParticipationView";
import { WishlistItems } from "@/app/wishlist/WishlistView";
import type { Wishlist } from "@/lib/api/organization";

type Props = {
  items: Wishlist["items"];
  onToggle: (id: string) => void;
  onReset: () => void;
};

export default function OrganizationDemoView({ items, onToggle, onReset }: Props) {
  const selected = items.filter(item => item.selected);
  return (
    <>
      <section className="space-y-2 rounded-2xl bg-wemo-gradient-soft p-4">
        <h2 className="font-bold">위모 나눔센터의 겨울나기 봉사팟</h2>
        <p className="text-sm leading-relaxed">
          센터에 필요한 물품을 고르면 봉사를 마친 이웃에게 어떻게 보일지 바로 확인할 수 있어요.
        </p>
        <p className="text-sm font-semibold text-wemo-muted">체험용 예시예요. 선택한 내용은 저장되지 않아요.</p>
      </section>
      <WishlistItems items={items} count={selected.length} onToggle={onToggle} />
      <section className="space-y-3 rounded-2xl bg-wemo-blue-50 p-4">
        <h2 className="font-bold text-wemo-blue-950">참여자가 기부할 수 있는 물품</h2>
        <div role="status" aria-atomic="true" className="flex flex-wrap gap-2 text-sm">
          {selected.map(item => (
            <span key={item.id} className="rounded-full bg-wemo-card px-3 py-2 font-semibold">{item.name}</span>
          ))}
          {!selected.length && <p>물품을 모두 해제하면 참여자는 보증금만 돌려받을 수 있어요.</p>}
        </div>
      </section>
      <div className="flex flex-wrap justify-between gap-2">
        <button className={secondary} type="button" onClick={onReset}>처음 선택으로</button>
        <Link className={secondary} href="/settings">내 설정으로</Link>
      </div>
    </>
  );
}
