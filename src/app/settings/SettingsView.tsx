import Link from "next/link";
import { input, points, secondary } from "@/app/ParticipationView";
import { Button, ButtonLink } from "@/components/Button";
import type { ApiError, Me } from "@/lib/api/onboarding";
import type { OrgRequest } from "@/lib/api/organization";

type Props = {
  me: Me; form: OrgRequest;
  busy: boolean; retrying: boolean; error: ApiError | null;
  onChange: (patch: Partial<OrgRequest>) => void;
  onSubmit: () => void; onRefresh: () => void;
};

const fields = [
  ["name", "기관명", "위모 나눔센터", 80],
  ["email", "기관 이메일", "wemo@example.invalid", 254],
  ["neighborhood", "기관 동네", "성수동", 40],
  ["address", "기관 주소", "나눔센터 1층 교육실", 200],
] as const;

function OrganizationForm({ me, form, busy, retrying, error, onSubmit, onChange, onRefresh }: Props) {
  const verified = me.orgStatus === "EMAIL_VERIFIED";
  const message = error?.code === "CODE_EXPIRED" || error?.code === "INVALID_CODE"
    ? "모의 인증을 마치지 못했어요. 다시 시도해 주세요." : error?.message;

  return (
    <form className="space-y-3" autoComplete="off" onSubmit={event => { event.preventDefault(); onSubmit(); }}>
      <p className="text-sm leading-relaxed text-wemo-muted">
        {verified ? "이메일 확인을 마쳤어요. 기존 신청으로 모의 승인을 완료하고 기관팟을 만들 수 있어요."
          : "예시 정보로 인증과 승인을 한 번에 체험해 보세요. 메일은 발송되지 않아요."}
        {" "}내 체험 기관의 이름과 장소가 팟에 공개돼요. 가상 정보만 사용해 주세요.
      </p>
      {!verified && (
        <details className="rounded-2xl border border-wemo-border bg-wemo-card px-4">
          <summary className="cursor-pointer py-3 font-semibold">{form.name || "체험 기관"} · 정보 수정</summary>
          <fieldset className="min-w-0 space-y-4 pb-4" disabled={busy || retrying}>
            {fields.map(([field, label, placeholder, maxLength]) => (
              <label className="block font-semibold" key={field}>{label}
                <input className={input} type={field === "email" ? "email" : "text"} required
                  value={form[field]} maxLength={maxLength} placeholder={placeholder}
                  onInvalid={event => { const panel = event.currentTarget.closest("details"); if (panel) panel.open = true; }}
                  onChange={event => onChange({ [field]: event.target.value })} />
              </label>
            ))}
          </fieldset>
        </details>
      )}
      {message && <p role="alert" className="text-wemo-primary">{message}</p>}
      {error?.code === "EMAIL_NOT_VERIFIED"
        ? <Button className="w-full" onClick={onRefresh}>인증 상태 다시 확인하기</Button>
        : <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "기관 인증 중…" : retrying ? "다시 시도" : verified ? "모의 승인하고 기관팟 만들기" : "기관 인증하고 팟 만들기"}
          </Button>}
      <Link className={secondary} href="/settings/organization-demo">위시리스트 미리보기</Link>
    </form>
  );
}

export function OrganizationDemoLink() {
  return (
    <div className="space-y-3 rounded-2xl bg-wemo-gradient-soft p-4">
      <p className="text-sm leading-relaxed">기관팟은 동네를 정한 후 설정에서 바로 만들 수 있어요.</p>
      <ButtonLink href="/settings/organization-demo" className="w-full">위시리스트 미리보기</ButtonLink>
    </div>
  );
}

export default function SettingsView(props: Props) {
  const { me } = props;
  return (
    <>
      <section className="rounded-3xl bg-wemo-gradient-soft p-5">
        <p className="text-sm font-semibold">{me.region}</p>
        <h2 className="mt-1 text-xl font-extrabold">{me.nickname}</h2>
        <Link className={secondary} href={"/profiles/" + me.publicId}>내 공개 프로필 보기</Link>
      </section>
      <nav aria-label="내 활동" className="divide-y divide-wemo-border rounded-2xl border border-wemo-border px-4 font-bold">
        <Link className="flex min-h-14 items-center justify-between gap-2" href="/wallet">포인트 지갑
          <span className="text-wemo-info">{points(me.pointBalance)}</span>
        </Link>
        <Link className="flex min-h-14 items-center" href="/history">포인트·기부 이력</Link>
        <Link className="flex min-h-14 items-center" href="/applications">내 신청 내역</Link>
        <Link className="flex min-h-14 items-center" href="/my-pods">내가 만든 팟</Link>
        {me.isOperator && <Link className="flex min-h-14 items-center" href="/admin/organization-requests">기관 승인 관리</Link>}
      </nav>
      <section id="organization" className="space-y-3">
        <h2 className="text-xl font-extrabold">기관 담당자</h2>
        {me.orgStatus === "APPROVED" && me.organization ? (
          <>
            <div className="space-y-1 rounded-2xl bg-wemo-gold-50 p-4">
              <p className="text-sm font-bold text-wemo-gold-800">{me.organization.name.startsWith("[체험] ") ? "모의 승인 완료" : "승인 완료"}</p>
              <p className="text-lg font-bold">{me.organization.name}</p>
              <p className="text-sm">{me.organization.neighborhood} · {me.organization.address}</p>
              <Link className={secondary} href={"/profiles/o_" + me.organization.id.replace(/^o_/, "")}>
                기관 공개 프로필 보기
              </Link>
            </div>
            <ButtonLink href="/pods/new?as=organization" className="w-full">기관팟 만들기</ButtonLink>
            <Link href="/wishlist" className={secondary}>기관 위시리스트 관리</Link>
          </>
        ) : <OrganizationForm {...props} />}
      </section>
    </>
  );
}
