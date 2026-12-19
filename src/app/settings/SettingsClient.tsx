"use client";

import { useState } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import { getMe, type Me } from "@/lib/api/onboarding";
import {
  requestOrganization, verifyOrganization, type Challenge, type OrgRequest, type PendingOrg,
} from "@/lib/api/organization";
import SettingsView from "./SettingsView";

function Settings({ me, refresh }: { me: Me; refresh: () => void }) {
  const [form, setForm] = useState<OrgRequest>({ name: "", email: "", neighborhood: me.region, address: "" });
  const [challenge, setChallenge] = useState<Challenge | null>(null);
  const [code, setCode] = useState("");
  const issue = usePodActivityWrite<Challenge>();
  const verify = usePodActivityWrite<PendingOrg>();
  const { busy, error, retrying } = challenge ? verify : issue;

  async function onSubmit() {
    if (challenge) {
      const result = await verify.submit(key => verifyOrganization(challenge.requestId, code, key));
      if (result) refresh();
    } else {
      const result = await issue.submit(key => requestOrganization(form, key));
      if (result) setChallenge(result);
    }
  }

  return (
    <SettingsView
      me={me} form={form} code={code} challenge={challenge}
      busy={busy} error={error} retrying={retrying}
      onChange={patch => { setForm({ ...form, ...patch }); issue.clearError(); }}
      onCode={value => { setCode(value); verify.clearError(); }}
      onEdit={() => { setCode(""); setChallenge(null); verify.clearError(); }}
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
    </ParticipationView>
  );
}
