import Image from "next/image";
import { useState } from "react";
import { Button, ButtonLink } from "@/components/Button";
import { ChristmasGift } from "@/components/ChristmasGift";
import { points, secondary } from "@/app/ParticipationView";
import { PodTime } from "@/app/pods/PodListView";
import type { DonationDetail, Proof } from "@/lib/api/settlement";

const names = {
  RECEIPT: "구매 영수증",
  DELIVERY_CONFIRMATION: "수령 확인서",
  CERTIFICATE: "기부증서",
  TAX_RECEIPT: "기부금영수증",
};

type ProofFile = Pick<Proof, "id" | "type"> & {
  urls: { preview: string; download: string } | null;
};

function ProofRow({ proof, onRefresh }: { proof: ProofFile; onRefresh: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const name = names[proof.type];
  return (
    <li className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <h3 className="font-bold">{name}</h3>
        {proof.urls ? (
          <div className="flex gap-4 text-sm">
            <button type="button" className="min-h-11 font-semibold text-wemo-info"
              aria-label={name + (expanded ? " 닫기" : " 미리보기")} aria-expanded={expanded}
              onClick={() => setExpanded(!expanded)}>
              {expanded ? "닫기" : "미리보기"}
            </button>
            <a className={secondary} aria-label={name + " 다운로드"} href={proof.urls.download}
              download={proof.type.toLowerCase() + ".svg"}>다운로드</a>
          </div>
        ) : <span className="py-3 text-sm text-wemo-muted">준비 중</span>}
      </div>
      {expanded && proof.urls && (
        failed ? (
          <div role="alert">
            <p>증빙을 열 수 없어요. 내역을 다시 확인해 주세요.</p>
            <button type="button" className={secondary} onClick={onRefresh}>내역 다시 읽기</button>
          </div>
        ) : (
          <Image src={proof.urls.preview} alt={name + " 모의 증빙"} unoptimized width={720} height={960}
            className="my-2 h-auto w-full rounded-xl border border-wemo-border" onError={() => setFailed(true)} />
        )
      )}
    </li>
  );
}

export default function DonationView({ donation, proofs, onRefresh, onReplay }: {
  donation: DonationDetail; proofs: ProofFile[]; onRefresh: () => void; onReplay?: () => void;
}) {
  const paid = donation.status === "PAID";
  return (
    <>
      <header className="flex items-center justify-between gap-3 rounded-2xl bg-wemo-gradient-soft p-5">
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-bold text-wemo-orange-800">{paid ? "모의 기부 완료" : "기부 취소"}</p>
          <h2 className="text-xl font-extrabold">{donation.organizationName}</h2>
          <PodTime value={donation.createdAt} />
        </div>
        {paid && <ChristmasGift className="size-16 shrink-0" />}
      </header>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">{paid ? "크리스마스 선물 · 기부 물품" : "기부 물품"}</h2>
        <ul className="space-y-2">
          {donation.items.map((item) => (
            <li key={item.itemId} className="flex items-center justify-between gap-3">
              <span>{item.name}<small className="block text-wemo-muted">{points(item.unitPoints)} × {item.quantity}개</small></span>
              <strong className="shrink-0 tabular-nums">{points(item.quantity * item.unitPoints)}</strong>
            </li>
          ))}
        </ul>
        <dl className="grid grid-cols-[1fr_auto] gap-2 border-t border-wemo-border pt-3 text-sm [&_dd]:text-right [&_dd]:tabular-nums">
          <dt>물품 합계</dt><dd>{points(donation.itemTotal)}</dd>
          <dt>배달비 (수수료)</dt><dd>{points(donation.deliveryFee)}</dd>
          <dt className="text-base font-bold">{paid ? "총 기부 금액" : "취소 금액"}</dt>
          <dd className="text-base font-extrabold">{points(donation.totalPoints)}</dd>
        </dl>
      </section>
      <section>
        <h2 className="text-lg font-bold">기부 증빙</h2>
        <p className="mt-1 text-sm leading-relaxed text-wemo-muted">
          실제 구매와 배송은 이루어지지 않아요. 아래 문서는 모두 시연용으로, 세금 신고에 사용할 수 없어요.
        </p>
        {paid ? (
          <>
            <ul className="mt-2 divide-y divide-wemo-border">
              {proofs.map((proof) => <ProofRow key={proof.id} proof={proof} onRefresh={onRefresh} />)}
            </ul>
            {(!proofs.length || proofs.some((proof) => !proof.urls)) && (
              <button className={secondary} type="button" onClick={onRefresh}>증빙 준비 상태 확인하기</button>
            )}
          </>
        ) : <p className="mt-2">취소한 기부의 증빙은 열 수 없어요.</p>}
      </section>
      {onReplay ? <Button className="w-full" onClick={onReplay}>다시 체험하기</Button>
        : <ButtonLink href="/applications" className="w-full">신청 내역으로</ButtonLink>}
    </>
  );
}
