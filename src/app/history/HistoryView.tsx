import Link from "next/link";
import { ledgerKinds, type LedgerEntry, type LedgerKind } from "@/lib/api/account-activity";
import { input, points, secondary } from "../ParticipationView";
import { PodTime } from "../pods/PodListView";

const labels: Record<LedgerKind, string> = {
  CHARGE: "충전", DEPOSIT_HOLD: "보증금 예치", DEPOSIT_RETURN: "보증금 반환",
  DEPOSIT_FORFEIT: "보증금 몰수", DONATION: "물품 기부", DONATION_CANCEL: "기부 취소",
  REFUND_REQUEST: "환불 신청",
};

export default function HistoryView({ type, onType, items, ready, hasMore, onMore }: {
  type: LedgerKind | ""; onType: (type: LedgerKind | "") => void;
  items: LedgerEntry[]; ready: boolean; hasMore: boolean; onMore: () => void;
}) {
  return (
    <>
      <nav className="flex gap-5" aria-label="내 정보">
        <Link className={secondary} href="/settings">설정</Link>
        <Link className={secondary} href="/wallet">포인트 지갑</Link>
      </nav>
      <label className="block font-bold">
        거래 종류
        <select className={input} value={type} onChange={e => onType(e.target.value as LedgerKind | "")}>
          <option value="">전체 이력</option>
          {ledgerKinds.map(kind => <option key={kind} value={kind}>{labels[kind]}</option>)}
        </select>
      </label>
      {ready && !items.length && (
        <p className="rounded-2xl bg-wemo-card p-6 text-center" role="status">
          {type ? labels[type] + " 이력이 없어요." : "아직 포인트를 사용한 내역이 없어요."}
        </p>
      )}
      <ol className="space-y-3">
        {items.map(item => (
          <li key={item.id} className="rounded-2xl border border-wemo-border bg-wemo-card px-5 py-4">
            <p className="text-sm text-wemo-muted"><PodTime value={item.createdAt} /></p>
            <h2 className="mt-2 flex flex-wrap justify-between gap-2 text-lg font-bold">
              {labels[item.type]} <span>{points(item.amount)}</span>
            </h2>
            <p className="mt-2 text-sm text-wemo-muted">
              {item.balanceDelta === 0 ? "잔액 변동 없음" : "잔액 변화 " + (item.balanceDelta > 0 ? "+" : "") + points(item.balanceDelta)}
              {" · "}거래 후 {points(item.balanceAfter)}
            </p>
            <div className="flex flex-wrap gap-x-4 text-sm">
              {item.podId && <Link className={secondary} href={"/pods/" + item.podId}>봉사팟 보기</Link>}
              {item.donationId ? (
                <Link className={secondary} href={"/donations/" + item.donationId}>기부 내역·증빙 보기</Link>
              ) : item.depositId && (
                <Link className={secondary} href={"/deposits/" + item.depositId}>보증금 내역 보기</Link>
              )}
            </div>
          </li>
        ))}
      </ol>
      {hasMore && <button className={secondary} type="button" onClick={onMore}>이력 더 보기</button>}
    </>
  );
}
