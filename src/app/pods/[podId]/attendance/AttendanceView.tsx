import Link from "next/link";
import { Button, ButtonLink } from "@/components/Button";
import { secondary } from "@/app/ParticipationView";
import { PodTime } from "@/app/pods/PodListView";
import type { AttendanceSheet, MyAttendance, Presence } from "@/lib/api/pod-activity";
import type { RequestError } from "@/lib/api/participation";
import type { PodCard } from "@/lib/api/pods";

const labels = { ATTENDED: "참석", ABSENT: "불참", PENDING: "확인 중" };

type ActivityProps = { pod: PodCard; onRefresh: () => void };

function ActivityHeader({ pod }: { pod: PodCard }) {
  return (
    <header className="space-y-1 rounded-2xl bg-wemo-gradient-soft p-5">
      <h2 className="text-lg font-bold">{pod.title}</h2>
      <PodTime value={pod.startsAt} />
    </header>
  );
}

export function TooEarlyView({ pod, onRefresh }: ActivityProps) {
  return (
    <>
      <ActivityHeader pod={pod} />
      <p role="status">{pod.status === "CANCELLED" ? "취소된 팟은 출석을 확인할 수 없어요." : "활동 다음 날부터 출석을 확인할 수 있어요."}</p>
      {pod.status === "CONFIRMED" && <ButtonLink href={"/pods/" + pod.id + "/room"} className="w-full">팟 방으로</ButtonLink>}
      {pod.status !== "CANCELLED" && <button className={secondary} onClick={onRefresh}>다시 확인하기</button>}
    </>
  );
}

export function ParticipantView({ pod, mine, onRefresh }: ActivityProps & { mine: MyAttendance }) {
  if (mine.status === "PENDING" && (pod.status === "CONFIRMED" || pod.status === "RECRUITING" || pod.status === "CANCELLED")) {
    return <TooEarlyView pod={pod} onRefresh={onRefresh} />;
  }
  return (
    <>
      <ActivityHeader pod={pod} />
      <section role="status" className="space-y-2">
        <h2 className="text-xl font-bold">{mine.auto && "자동 "}{labels[mine.status]}</h2>
        {mine.confirmedAt && <div className="text-sm text-wemo-muted"><PodTime value={mine.confirmedAt} /> 확인</div>}
        {mine.status === "PENDING" && <p>담당자의 확인을 기다리고 있어요. 7일 동안 확인이 없으면 자동으로 참석 처리돼요.</p>}
        {mine.status === "ABSENT" && <p>불참으로 확인되어 보증금이 몰수됐어요. 결과가 다르면 담당자에게 문의해 주세요.</p>}
        {mine.status === "ATTENDED" && <p>함께해 주셔서 감사해요. {mine.review ? "남겨 주신 후기를 다시 볼 수 있어요." : "오늘의 활동은 어땠나요?"}</p>}
      </section>
      {mine.status === "ATTENDED" && (
        <div className="space-y-2">
          <ButtonLink className="w-full" href={"/pods/" + pod.id + "/review"}>{mine.review ? "내 후기 보기" : "후기 남기기"}</ButtonLink>
          <Link className={secondary + " w-full"} href={"/deposits/" + mine.depositId}>보증금 정산·내역 확인</Link>
        </div>
      )}
      <div className="flex justify-between gap-3">
        <Link className={secondary} href="/applications">신청 내역</Link>
        <button className={secondary} onClick={onRefresh}>다시 확인하기</button>
      </div>
    </>
  );
}

type ManagerProps = ActivityProps & {
  sheet: AttendanceSheet;
  submitted: boolean;
  choices: Record<string, Presence>;
  changes: { applicationId: string; nickname: string; status: Presence }[];
  confirming: boolean;
  complete: boolean;
  busy: boolean;
  retrying: boolean;
  error: RequestError | null;
  onChoose: (applicationId: string, status: Presence) => void;
  onSave: () => void;
  onBack: () => void;
};

function Roster({ sheet, submitted, choices, onChoose }: Pick<ManagerProps, "sheet" | "submitted" | "choices" | "onChoose">) {
  return (
    <ul className="divide-y divide-wemo-border rounded-2xl bg-wemo-card px-4">
      {sheet.entries.map(({ applicationId, nickname, status, auto }) => (
        <li key={applicationId} className="flex items-center justify-between gap-3 py-3">
          <strong className="min-w-0">{nickname}</strong>
          {submitted ? (
            <div className="flex shrink-0 items-center gap-3">
              <span className={status === "ABSENT" ? "text-wemo-primary" : "text-wemo-info"}>{auto && "자동 "}{labels[status]}</span>
              {status === "ATTENDED" && (
                <button
                  className="min-h-11 px-2 font-semibold underline underline-offset-4"
                  aria-label={nickname + " 출석 정정"}
                  onClick={() => onChoose(applicationId, "ABSENT")}
                >정정</button>
              )}
            </div>
          ) : (
            <div role="group" aria-label={nickname + " 출석"} className="flex shrink-0 gap-2">
              {(["ATTENDED", "ABSENT"] as const).map((value) => (
                <button
                  key={value} type="button"
                  className={"min-h-11 rounded-xl border px-3 font-bold " + (
                    choices[applicationId] !== value ? "border-wemo-border text-wemo-muted"
                      : value === "ATTENDED" ? "border-wemo-info bg-wemo-info text-wemo-on-primary"
                      : "border-wemo-primary bg-wemo-primary text-wemo-on-primary"
                  )}
                  aria-pressed={choices[applicationId] === value}
                  onClick={() => onChoose(applicationId, value)}
                >{labels[value]}</button>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function ManagerView(props: ManagerProps) {
  const { pod, sheet, submitted, changes, confirming, busy, retrying, error, onRefresh, onSave, onBack } = props;
  const absent = changes.filter((change) => change.status === "ABSENT");
  const reload = error && ["STALE_VERSION", "INVALID_ROSTER", "ATTENDANCE_NOT_OPEN", "SETTLEMENT_CONFLICT"].includes(error.code);
  return (
    <>
      <ActivityHeader pod={pod} />
      {confirming ? (
        <section className="space-y-3" role="status">
          <h2 className="text-xl font-bold">
            {submitted ? changes[0].nickname + " 님을 " + labels[changes[0].status] + "으로 정정할까요?"
              : "참석 " + (changes.length - absent.length) + "명 · 불참 " + absent.length + "명"}
          </h2>
          {absent.length > 0 ? (
            <div className="space-y-2 rounded-xl bg-wemo-coral-50 p-4 text-wemo-coral-800">
              <p>불참으로 처리하면 보증금이 몰수돼요. 제출한 뒤에는 참석으로 되돌릴 수 없어요.</p>
              <p className="font-bold">{absent.map(({ nickname }) => nickname).join(", ")}</p>
            </div>
          ) : <p>{submitted ? "정정하면 참석 기록과 보증금 상태가 함께 변경돼요." : "모든 참여자를 참석으로 처리할까요?"}</p>}
        </section>
      ) : (
        <>
          <div className="space-y-1" role="status">
            <h2 className="text-lg font-bold">{submitted ? "출석 확인 완료" : "참여자별로 출석을 선택해 주세요"}</h2>
            <p className="text-sm text-wemo-muted">
              {sheet.submittedAt ? <><PodTime value={sheet.submittedAt} /> 확인 · 후기 작성과 정산 전에는 참석을 불참으로 정정할 수 있어요.</>
                : <><PodTime value={sheet.dueAt} />까지 제출하지 않으면 모두 자동으로 참석 처리돼요.</>}
            </p>
          </div>
          <Roster {...props} />
        </>
      )}
      {error && <p className="font-semibold text-wemo-primary" role="alert">{error.message}</p>}
      {reload ? <Button className="w-full" onClick={onRefresh}>최신 명단 불러오기</Button>
        : confirming ? (
          <div className="space-y-2">
            <Button className="w-full" onClick={onSave} disabled={busy}>
              {busy ? "저장 중…" : retrying ? "같은 내용으로 다시 시도" : submitted ? "정정 확정하기" : "출석 제출하기"}
            </Button>
            <button className={secondary + " w-full"} onClick={retrying ? onRefresh : onBack} disabled={busy}>
              {retrying ? "저장 결과 다시 확인하기" : "돌아가기"}
            </button>
          </div>
        ) : submitted ? <Link className={secondary} href="/my-pods">모집 내역으로</Link>
          : <Button className="w-full" onClick={onSave} disabled={!props.complete}>선택 확인하기 ({changes.length}/{sheet.entries.length})</Button>}
    </>
  );
}
