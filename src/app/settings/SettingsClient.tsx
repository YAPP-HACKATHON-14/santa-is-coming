"use client";

import { useState } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { getMe, type Me } from "@/lib/api/onboarding";
import { organizationApplication, type OrgRequest, type Approval } from "@/lib/api/organization";
import RestartClient from "./RestartClient";
import SettingsView, { OrganizationDemoLink } from "./SettingsView";

function Settings({ me, refresh }: { me: Me; refresh: () => void }) {
  const [form, setForm] = useState<OrgRequest>({
    name: "위모 나눔센터", email: "wemo@example.invalid", neighborhood: me.region, address: "나눔센터 1층 교육실",
  });
  const { submit, busy, error, retrying, clearError } = usePodActivityWrite<Approval>();

  const [opening, setOpening] = useState(false);

  async function onSubmit() {
    if (opening) return;
    const result = await submit(organizationApplication(form, me.orgStatus === "EMAIL_VERIFIED"));
    if (result) {
      setOpening(true);
      window.location.replace("/pods/new?as=organization");
    }
  }

  return (
    <>
      <SettingsView
        me={me} form={form} busy={busy || opening} error={error} retrying={retrying}
        onChange={patch => { setForm({ ...form, ...patch }); clearError(); }}
        onSubmit={onSubmit} onRefresh={refresh}
      />
      {!busy && !opening && <RestartClient userId={me.id} />}
    </>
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
