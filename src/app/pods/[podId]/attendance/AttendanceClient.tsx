"use client";

import { useCallback, useState } from "react";
import { ParticipationView, RequestState } from "@/app/ParticipationView";
import { useParticipationData } from "@/hooks/useParticipation";
import { usePodActivityWrite } from "@/hooks/usePodActivityWrite";
import {
  correctAttendance, getAttendance, getMyAttendance, submitAttendance,
  type AttendanceSheet, type MyAttendance, type Presence,
} from "@/lib/api/pod-activity";
import type { Result } from "@/lib/api/participation";
import { getPod, type PodDetail } from "@/lib/api/pods";
import { ManagerView, ParticipantView, TooEarlyView } from "./AttendanceView";

type AttendanceData = {
  pod: PodDetail;
} & ({ sheet: AttendanceSheet } | { mine: MyAttendance } | { early: true });

export default function AttendanceClient({ podId }: { podId: string }) {
  const { result, onRetry } = useParticipationData(useCallback(async (signal): Promise<Result<AttendanceData>> => {
    const detail = await getPod(podId, signal);
    if ("error" in detail) return detail;
    const pod = detail.data;
    if (pod.canManageAttendance) {
      const sheet = await getAttendance(podId, signal);
      if ("data" in sheet) return { data: { pod, sheet: sheet.data } };
      if (sheet.error.code !== "ATTENDANCE_NOT_OPEN") return sheet;
    } else {
      const mine = await getMyAttendance(podId, signal);
      if ("data" in mine) {
        if (mine.data.status === "PENDING" && (pod.status === "CONFIRMED" || pod.status === "RECRUITING")) {
          // A first attendance read can advance a pod past its deadline.
          const updated = await getPod(podId, signal);
          if ("error" in updated) return updated;
          return { data: { pod: updated.data, mine: mine.data } };
        }
        return { data: { pod, mine: mine.data } };
      }
      if (mine.error.code !== "ATTENDANCE_NOT_OPEN") return mine;
    }
    return { data: { pod, early: true } };
  }, [podId]));

  const data = result && "data" in result ? result.data : null;
  return (
    <ParticipationView title={data?.pod.canManageAttendance ? "출석 관리" : "내 출석 확인"} podId={podId}>
      {!data ? <RequestState error={result && "error" in result ? result.error : undefined} podId={podId} onRetry={onRetry} />
        : "early" in data ? <TooEarlyView pod={data.pod} onRefresh={onRetry} />
        : "mine" in data ? <ParticipantView pod={data.pod} mine={data.mine} onRefresh={onRetry} />
        : <Manager pod={data.pod} initial={data.sheet} onRefresh={onRetry} />}
    </ParticipationView>
  );
}

function Manager({ pod, initial, onRefresh }: {
  pod: PodDetail; initial: AttendanceSheet; onRefresh: () => void;
}) {
  const [sheet, setSheet] = useState(initial);
  const [choices, setChoices] = useState<Record<string, Presence>>({});
  const [confirming, setConfirming] = useState(false);
  const { busy, error, retrying, submit, clearError } = usePodActivityWrite<AttendanceSheet>();
  const submitted = sheet.submittedAt != null;
  const changes = sheet.entries.flatMap(({ applicationId, nickname }) => {
    const status = choices[applicationId];
    return status ? [{ applicationId, nickname, status }] : [];
  });
  const complete = changes.length > 0 && changes.length === (submitted ? 1 : sheet.entries.length);

  function choose(applicationId: string, status: Presence) {
    if (busy || retrying || confirming) return;
    clearError();
    if (submitted) {
      setChoices({ [applicationId]: status });
      setConfirming(true);
    } else {
      setChoices((current) => ({ ...current, [applicationId]: status }));
    }
  }

  async function save() {
    if (!complete || busy) return;
    if (!confirming) return setConfirming(true);
    const version = sheet.version;
    const entries = changes.map(({ applicationId, status }) => ({ applicationId, status }));
    const updated = await submit((key) => submitted
      ? correctAttendance(pod.id, entries[0].applicationId, { version, status: entries[0].status }, key)
      : submitAttendance(pod.id, { version, entries }, key));
    if (updated) {
      setSheet(updated);
      setChoices({});
      setConfirming(false);
    }
  }

  return (
    <ManagerView
      pod={pod} sheet={sheet} choices={choices} changes={changes}
      complete={complete} confirming={confirming} submitted={submitted}
      busy={busy} retrying={retrying} error={error}
      onChoose={choose} onSave={save} onRefresh={onRefresh}
      onBack={() => {
        if (submitted) setChoices({});
        clearError();
        setConfirming(false);
      }}
    />
  );
}
