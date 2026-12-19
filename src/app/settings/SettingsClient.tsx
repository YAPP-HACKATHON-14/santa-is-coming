"use client";

import { useState } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { getMe, type Me } from "@/lib/api/onboarding";
import { organizationApplication, type OrgRequest, type PendingOrg } from "@/lib/api/organization";
import SettingsView, { OrganizationDemoLink } from "./SettingsView";

function Settings({ me, refresh }: { me: Me; refresh: () => void }) {
  const [form, setForm] = useState<OrgRequest>({
    name: "위모 나눔센터", email: "wemo@example.invalid", neighborhood: me.region, address: "나눔센터 1층 교육실",
  });
  const { submit, busy, error, retrying, clearError } = usePodActivityWrite<PendingOrg>();

  async function onSubmit() {
    const result = await submit(organizationApplication(form));
    if (result) refresh();
  }

  return (
    <SettingsView
      me={me} form={form} busy={busy} error={error} retrying={retrying}
      onChange={patch => { setForm({ ...form, ...patch }); clearError(); }}
      onSubmit={onSubmit} onRefresh={refresh}
    />
  );
}

export default function SettingsClient() {
  const { result, onRetry } = useParticipationData(getMe);
  return (
    <ParticipationView title="내 설정">
      {result && "data" in result
        ? <Settings me={result.data} refresh={onRetry} />
        : <RequestState error={result?.error} onRetry={onRetry} />}
      {result && "error" in result && ["UNAUTHENTICATED", "PROFILE_INCOMPLETE"].includes(result.error.code) && (
        <OrganizationDemoLink />
      )}
    </ParticipationView>
  );
}
