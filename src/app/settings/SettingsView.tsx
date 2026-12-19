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

function OrganizationForm({
  form, busy, retrying, error, onSubmit, onChange, onRefresh,
}: Props) {
  const alreadySubmitted = error?.code === "ALREADY_VERIFIED" || error?.code === "ALREADY_APPROVED";
  const message = error?.code === "CODE_EXPIRED" || error?.code === "INVALID_CODE"
    ? "모의 인증을 마치지 못했어요. 다시 신청해 주세요." : error?.message;

  return (
    <details className="rounded-2xl border border-wemo-border bg-wemo-card px-4">
      <summary className="cursor-pointer py-4 font-bold">기관 승인 신청</summary>
      <form className="space-y-4 pb-4" autoComplete="off" onSubmit={event => { event.preventDefault(); onSubmit(); }}>
        <p className="text-sm leading-relaxed text-wemo-muted">
          예시 정보로 신청할 수 있어요. 이메일 인증은 자동으로 처리되며 메일은 발송되지 않아요.
          운영자가 승인하면 기관팟을 만들 수 있어요. 실제 개인정보는 입력하지 마세요.
        </p>
        <fieldset className="min-w-0 space-y-4" disabled={busy || retrying || alreadySubmitted}>
          {fields.map(([field, label, placeholder, maxLength]) => (
            <label className="block font-semibold" key={field}>{label}
              <input className={input} type={field === "email" ? "email" : "text"} required
                value={form[field]} maxLength={maxLength} placeholder={placeholder}
                onChange={event => onChange({ [field]: event.target.value })} />
            </label>
          ))}
        </fieldset>
        {message && <p role="alert" className="text-wemo-primary">{message}</p>}
        {alreadySubmitted ? (
          <button className={secondary} type="button" onClick={onRefresh}>승인 상태 확인하기</button>
        ) : (
          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? "신청 중…" : retrying ? "다시 시도" : "모의 인증하고 승인 신청하기"}
          </Button>
        )}
      </form>
    </details>
  );
}

export function OrganizationDemoLink() {
  return (
    <div className="space-y-3 rounded-2xl bg-wemo-gradient-soft p-4">
      <p className="text-sm leading-relaxed">신청이나 승인 없이 기관에서 필요한 기부 물품을 직접 골라 보세요.</p>
      <ButtonLink href="/settings/organization-demo" className="w-full">기관 담당자 체험하기</ButtonLink>
    </div>
  );
}

export default function SettingsView(props: Props) {
  const { me, onRefresh } = props;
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
      <section className="space-y-3">
        <h2 className="text-xl font-extrabold">기관 담당자</h2>
        {me.orgStatus !== "APPROVED" && <OrganizationDemoLink />}
        {me.orgStatus === "APPROVED" && me.organization ? (
          <>
            <div className="space-y-1 rounded-2xl bg-wemo-gold-50 p-4">
              <p className="text-sm font-bold text-wemo-gold-800">승인 완료</p>
              <p className="text-lg font-bold">{me.organization.name}</p>
              <p className="text-sm">{me.organization.neighborhood} · {me.organization.address}</p>
              <Link className={secondary} href={"/profiles/o_" + me.organization.id.replace(/^o_/, "")}>
                기관 공개 프로필 보기
              </Link>
            </div>
            <ButtonLink href="/wishlist" className="w-full">기관 위시리스트 관리</ButtonLink>
            <Link href="/pods/new" className={secondary}>봉사팟 만들기</Link>
          </>
        ) : me.orgStatus === "EMAIL_VERIFIED" ? (
          <>
            <p className="rounded-2xl bg-wemo-gold-50 p-4 leading-relaxed" role="status">
              <strong className="block">운영자 승인 대기 중</strong>
              모의 이메일 확인을 마쳤어요. 별도로 지정된 운영자가 승인해야 기관팟과 위시리스트를 관리할 수 있어요.
            </p>
            <button type="button" className={secondary} onClick={onRefresh}>승인 상태 확인하기</button>
          </>
        ) : <OrganizationForm {...props} />}
      </section>
    </>
  );
}
