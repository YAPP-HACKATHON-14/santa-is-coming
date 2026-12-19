import Link from "next/link";
import { Button } from "@/components/Button";
import { input, points, secondary } from "@/app/ParticipationView";
import type { usePodCreate } from "@/hooks/usePodCreate";
import { PodTime } from "../PodListView";

type PodCreateProps = ReturnType<typeof usePodCreate>;
const label = "block min-w-0 text-sm font-bold";
const note = "text-sm leading-relaxed text-wemo-muted";
const segment = "min-h-11 rounded-xl px-2 text-sm font-bold text-wemo-muted aria-pressed:bg-wemo-ink aria-pressed:text-wemo-card";
const group = "grid gap-1 rounded-2xl border border-wemo-border bg-wemo-card p-1";
const heading = "text-lg font-extrabold tracking-tight";

function DraftEditor({ form, busy, draftError, previous, onGenerate, onChange, preview }: PodCreateProps) {
  return (
    <section className="space-y-4">
      <div className="space-y-3 rounded-3xl bg-wemo-gradient-soft p-4" aria-busy={busy === "generate"}>
        <label className="block">
          <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6 text-wemo-primary" fill="currentColor">
              <path d="M10 3Q11 12 20 13Q11 14 10 23Q9 14 0 13Q9 12 10 3M19 0Q19.5 4.5 24 5Q19.5 5.5 19 10Q18.5 5.5 14 5Q18.5 4.5 19 0" />
            </svg>
            AI로 봉사팟 만들기
            <span className="ml-auto text-xs font-medium text-wemo-muted">선택</span>
          </span>
          <span className="mt-1 block text-sm">하고 싶은 활동이나 잘하는 일을 알려 주세요.</span>
          <textarea rows={3} className={input + " py-3"} maxLength={500} value={form.brief}
            placeholder="예) 성수동에서 4명이 2시간 동안 플로깅을 하고 싶어요."
            onChange={(event) => onChange({ brief: event.target.value })} />
        </label>
        <p className="text-xs leading-relaxed text-wemo-ink">
          {preview ? "미리보기에서는 입력 내용을 전송하지 않고 예시 초안을 보여줘요."
            : (form.organizerType === "ORGANIZATION" ? "입력 내용, 최소 인원, 봉사 대상과 안전 안내를" : "입력 내용과 최소 인원을") + " OpenAI에 보내요."}
          {" "}이름, 연락처, 상세 주소는 적지 마세요.
        </p>
        <Button className="w-full" type="button" onClick={onGenerate} disabled={!!busy || !form.brief.trim()}>
          {busy === "generate" ? "모집글을 쓰고 있어요…" : form.title || form.description ? "AI로 제목·소개 다시 쓰기" : "AI로 모집글 초안 만들기"}
        </Button>
        {draftError ? (
          <p role="alert" className="text-sm font-semibold text-wemo-coral-900">{draftError.message}</p>
        ) : previous && (
          <div role="status" className="text-sm font-semibold">
            제목과 소개를 채웠어요. 내용을 확인하고 자유롭게 고쳐 주세요.
            {(previous.title || previous.description) && (
              <button className={secondary + " ml-2"} type="button" onClick={() => onChange(previous)}>이전 글로 되돌리기</button>
            )}
          </div>
        )}
      </div>
      <label className={label}>
        제목
        <input className={input} required maxLength={80} value={form.title} placeholder="봉사팟 이름을 지어 주세요"
          onChange={(event) => onChange({ title: event.target.value })} />
      </label>
      <label className={label}>
        활동 소개
        <textarea className={input + " py-3 leading-relaxed"} required rows={6} maxLength={2000} value={form.description}
          placeholder="무엇을 함께할지, 준비할 것이 있는지 알려 주세요."
          onChange={(event) => onChange({ description: event.target.value })} />
      </label>
    </section>
  );
}

function OrganizationFields({ organization, form, onChange }: PodCreateProps) {
  if (!organization) return (
    <Link className={secondary} href="/settings#organization">기관팟을 만들려면 기관 인증하기 →</Link>
  );
  return (
    <section className="space-y-3">
      <div role="group" aria-label="모집 주체" className={group + " grid-cols-2"}>
        {(["INDIVIDUAL", "ORGANIZATION"] as const).map((type) => (
          <button type="button" className={segment} key={type} aria-pressed={form.organizerType === type}
            onClick={() => onChange({ organizerType: type })}>{type === "INDIVIDUAL" ? "개인팟" : "기관팟"}</button>
        ))}
      </div>
      {form.organizerType === "ORGANIZATION" && (
        <>
          <div className="rounded-2xl bg-wemo-blue-50 p-4">
            <h2 className="font-bold">{organization.name}</h2>
            <p className="mt-1 text-sm">{organization.neighborhood} · {organization.address}</p>
          </div>
          <p className={note}>이름과 연락처는 빼고 대상과 인원만 적어 주세요.</p>
          <label className={label}>
            봉사 대상
            <input className={input} required maxLength={500} placeholder="예) 동네 어르신 10가구" value={form.targetInfo}
              onChange={(event) => onChange({ targetInfo: event.target.value })} />
          </label>
          <label className={label}>
            안전 안내
            <textarea className={input + " py-3"} required rows={3} maxLength={1000} value={form.safetyNotice}
              placeholder="예) 실내 활동만 가능해요. 사진 촬영은 금지예요."
              onChange={(event) => onChange({ safetyNotice: event.target.value })} />
          </label>
          <label className="flex min-h-11 items-center gap-2 font-semibold">
            <input type="checkbox" className="size-5 accent-wemo-primary" checked={form.wishlistEnabled}
              onChange={(event) => onChange({ wishlistEnabled: event.target.checked })} />
            기관 위시리스트 연결
          </label>
        </>
      )}
    </section>
  );
}

function Conditions({ form, firstDate, deadline, onChange }: PodCreateProps) {
  return (
    <>
      <section className="space-y-4 border-t border-wemo-border pt-5">
        <h2 className={heading}>언제 어디서 모일까요?</h2>
        {form.organizerType === "INDIVIDUAL" && (
          <>
            <label className={label}>
              활동 동네
              <input required maxLength={40} className={input} value={form.neighborhood} placeholder="성수동"
                onChange={(event) => onChange({ neighborhood: event.target.value })} />
            </label>
            <label className={label}>
              모임 장소
              <input required maxLength={200} className={input} value={form.place} placeholder="예) 서울숲 정문 앞"
                onChange={(event) => onChange({ place: event.target.value })} />
            </label>
          </>
        )}
        <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-2">
          <label className={label}>
            봉사 날짜
            <input required type="date" className={input} min={firstDate} max="9999-12-31" value={form.date}
              onChange={(event) => onChange({ date: event.target.value })} />
          </label>
          <label className={label}>
            시작 시간 (한국)
            <input required type="time" className={input} value={form.time}
              onChange={(event) => onChange({ time: event.target.value })} />
          </label>
        </div>
        <p className={note}>봉사 시작 5일 전 마감{deadline && <> · <PodTime value={deadline} /></>}</p>
      </section>
      <section className="space-y-4 border-t border-wemo-border pt-5">
        <h2 className={heading}>참여 조건</h2>
        <div className="grid grid-cols-2 gap-2">
          <label className={label}>
            최소 인원 (명)
            <input type="number" inputMode="numeric" className={input} required min={1} max={1000} value={form.minimum}
              placeholder="예) 4" onChange={(event) => onChange({ minimum: event.target.value })} />
          </label>
          <label className={label}>
            최대 인원 (선택)
            <input type="number" inputMode="numeric" className={input} min={form.minimum || 1} max={1000} value={form.maximum}
              placeholder="제한 없음" onChange={(event) => onChange({ maximum: event.target.value })} />
          </label>
        </div>
        <div>
          <p className={label}>참여 연령</p>
          <div className={group + " mt-2 grid-cols-3"} role="group" aria-label="참여 연령">
            {([["NONE", "제한 없음"], ["ADULT_ONLY", "성인만"], ["RANGE", "직접 설정"]] as const).map(([type, name]) => (
              <button type="button" className={segment} key={type} aria-pressed={form.ageType === type}
                onClick={() => onChange({ ageType: type })}>{name}</button>
            ))}
          </div>
        </div>
        {form.ageType === "RANGE" && (
          <div className="grid grid-cols-2 gap-2">
            <label className={label}>
              최소 나이 (만)
              <input type="number" required inputMode="numeric" className={input} min={0} max={120} value={form.minAge}
                onChange={(event) => onChange({ minAge: event.target.value })} />
            </label>
            <label className={label}>
              최대 나이 (만)
              <input type="number" required inputMode="numeric" className={input} min={form.minAge || 0} max={120} value={form.maxAge}
                onChange={(event) => onChange({ maxAge: event.target.value })} />
            </label>
          </div>
        )}
        {form.ageType !== "NONE" && (
          <label className={label}>
            연령 제한 사유
            <input className={input} required maxLength={200} value={form.reason} placeholder="참여자에게 사유를 안내해요"
              onChange={(event) => onChange({ reason: event.target.value })} />
          </label>
        )}
      </section>
    </>
  );
}

function Deposit({ deposit, balance, shortfall, retrying }: PodCreateProps) {
  return (
    <section className="space-y-3 rounded-2xl bg-wemo-card p-4">
      <h2 className={heading}>모집자 보증금</h2>
      {retrying ? <p className={note}>등록 결과를 확인하고 있어요. 같은 요청을 다시 보내도 중복으로 예치되지 않아요.</p>
        : deposit === 0 ? <p className={note}>승인된 기관은 보증금 없이 모집할 수 있어요.</p> : (
        <>
          <dl className="grid grid-cols-[1fr_auto] gap-2 tabular-nums [&_dd]:text-right [&_dd]:font-bold">
            <dt>사용 가능</dt><dd>{points(balance)}</dd>
            <dt>등록할 때 맡길 금액</dt><dd>{points(deposit)}</dd>
            {shortfall > 0
              ? <><dt>부족한 포인트</dt><dd className="text-wemo-primary">{points(shortfall)}</dd></>
              : <><dt>등록 후 잔액</dt><dd>{points(balance - deposit)}</dd></>}
          </dl>
          <p className={note}>최소 인원이 모이지 않으면 전액 돌아와요. 불참하면 보증금을 잃을 수 있어요. 체험용 포인트로만 진행해요.</p>
        </>
      )}
    </section>
  );
}

export default function PodCreateView(props: PodCreateProps) {
  const { busy, retrying, error, next, deposit, onSubmit, issue, canCreate } = props;
  return (
    <form autoComplete="off" className="-mb-12 space-y-5 [&_input]:scroll-mb-32 [&_textarea]:scroll-mb-32" onSubmit={(event) => event.preventDefault()}>
      <fieldset className="min-w-0 space-y-6" disabled={!!busy || retrying}>
        <OrganizationFields {...props} />
        <DraftEditor {...props} />
        <Conditions {...props} />
      </fieldset>
      <Deposit {...props} />
      {error && <p role="alert" className="font-semibold text-wemo-primary">{error.message}</p>}
      <Link className={secondary} href="/my-pods">내가 모집한 팟 보기</Link>
      {next && (
        <div className="space-y-3">
          <p className={note}>작성한 내용은 이 탭에 보관돼요. 돌아와서 직접 등록해 주세요.</p>
          <Button className="w-full" type="button" disabled={!!busy} onClick={onSubmit}>
            {next === "verify" ? "모의 본인인증 하기" : "포인트 충전하기"}
          </Button>
        </div>
      )}
      <div className="sticky bottom-0 z-10 -mx-5 space-y-2 border-t border-wemo-border bg-wemo-surface px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {issue && !error && <p id="create-hint" className={note + " text-center"}>{issue}</p>}
        <Button
          className="w-full disabled:border-wemo-border disabled:bg-wemo-ink/5 disabled:bg-none disabled:text-wemo-muted disabled:opacity-100 disabled:shadow-none"
          type="button"
          disabled={!canCreate}
          aria-describedby={issue && !error ? "create-hint" : undefined}
          onClick={(event) => {
            if (retrying || event.currentTarget.form?.reportValidity()) onSubmit();
          }}
        >
          {busy === "submit" ? "등록 중…" : retrying ? "같은 요청으로 다시 시도"
            : !canCreate ? "봉사팟 만들기"
            : deposit ? points(deposit) + " 맡기고 봉사팟 만들기" : "기관팟 등록하기"}
        </Button>
      </div>
    </form>
  );
}
