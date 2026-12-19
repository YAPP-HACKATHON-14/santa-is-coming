"use client";

import Link from "next/link";
import { useState } from "react";
import { ParticipationView, RequestState, secondary } from "@/app/ParticipationView";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { usePodHistory } from "@/hooks/usePodHistory";
import { approveOrganization, getPendingOrgs, type Approval } from "@/lib/api/organization";
import OrganizationRequestsView from "./OrganizationRequestsView";

function PendingList({ onRefresh }: { onRefresh: (notice: string) => void }) {
  const { items, error, loading, hasMore, onMore, onRetry } = usePodHistory(getPendingOrgs);
  const [selected, setSelected] = useState<string | null>(null);
  const { submit, busy, retrying, error: writeError, clearError } = usePodActivityWrite<Approval>();

  async function onApprove() {
    if (!selected || loading) return;
    const approved = await submit(key => approveOrganization(selected, key));
    // The old page cursor may refer to the now approved request. Start a new list.
    if (approved) onRefresh("기관을 승인했어요.");
  }

  if (error) return <RequestState error={error} onRetry={onRetry} />;
  if (!items.length && loading) return <RequestState onRetry={onRetry} />;
  return (
    <OrganizationRequestsView
      items={items} selected={selected} error={writeError} retrying={retrying}
      busy={busy || loading} hasMore={hasMore} onMore={onMore} onApprove={onApprove}
      onSelect={id => { setSelected(id); clearError(); }} onRefresh={() => onRefresh("")}
    />
  );
}

export default function OrganizationRequestsClient() {
  const [list, setList] = useState({ version: 0, notice: "" });
  return (
    <ParticipationView title="기관 승인 관리">
      <Link className={secondary} href="/settings">내 설정으로</Link>
      {list.notice && <p role="status" className="rounded-xl bg-wemo-gold-50 p-4">{list.notice}</p>}
      <PendingList key={list.version} onRefresh={notice => setList({ version: list.version + 1, notice })} />
    </ParticipationView>
  );
}
