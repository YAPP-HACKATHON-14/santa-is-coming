import Link from "next/link";
import { input, points, secondary } from "@/app/ParticipationView";
import { Button, ButtonLink } from "@/components/Button";
import type { ApiError, Me } from "@/lib/api/onboarding";
import type { Challenge, OrgRequest } from "@/lib/api/organization";

type Props = {
  me: Me; form: OrgRequest; challenge: Challenge | null; code: string;
  busy: boolean; retrying: boolean; error: ApiError | null;
  onChange: (patch: Partial<OrgRequest>) => void; onCode: (value: string) => void;
  onEdit: () => void; onSubmit: () => void; onRefresh: () => void;
};

const fields = [
  ["name", "기관명", "위모 나눔센터", 80],
  ["email", "기관 이메일", "wemo@example.com", 254],
  ["neighborhood", "기관 동네", "성수동", 40],
  ["address", "기관 주소", "나눔센터 1층 교육실", 200],
] as const;

function OrganizationForm({
  form, challenge, code, busy, retrying, error, onSubmit, onChange, onCode, onEdit, onRefresh,
}: Props) {
  const expired = error?.code === "CODE_EXPIRED";
  return (
    <form className="space-y-4" onSubmit={event => { event.preventDefault(); onSubmit(); }}>
      {challenge ? (
        <>
          <p className="rounded-2xl bg-wemo-gold-50 p-4 text-sm leading-relaxed" role="status">
            <strong className="block text-base">{form.email}</strong>
            실제 메일은 발송되지 않아요. 시연용 인증 번호 <strong>141414</strong>를 입력해 주세요.
            <span className="mt-1 block text-wemo-muted">
              <time dateTime={challenge.expiresAt}>
                {new Date(challenge.expiresAt).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Seoul" })}
              </time>까지 유효해요.
            </span>
          </p>
          <label className="block font-semibold">모의 인증 번호
            <input className={input} inputMode="numeric" autoComplete="off" pattern="[0-9]{6}" required
              placeholder="숫자 6자리" maxLength={6} value={code} disabled={busy || retrying || expired}
              onChange={event => onCode(event.target.value.replace(/\D/g, ""))} />
          </label>
        </>
      ) : (
        <>
          <p className="text-sm leading-relaxed text-wemo-muted">
            모의 이메일 확인 후 운영자가 승인하면 기관팟을 만들 수 있어요. 실제 메일은 발송되지 않으니 가상 정보만 입력해 주세요.
          </p>
          {fields.map(([field, label, placeholder, maxLength]) => (
            <label key={field} className="block font-semibold">{label}
              <input className={input} name={field} type={field === "email" ? "email" : "text"}
                value={form[field]} maxLength={maxLength} required autoComplete="off"
                placeholder={placeholder} disabled={busy || retrying}
                onChange={event => onChange({ [field]: event.target.value })} />
            </label>
          ))}
        </>
      )}
      {error && <p role="alert" className="text-wemo-primary">{error.message}</p>}
      {error && ["ALREADY_APPROVED", "ALREADY_VERIFIED"].includes(error.code) ? (
        <button className={secondary} type="button" onClick={onRefresh}>승인 상태 확인하기</button>
      ) : (
        <Button className="w-full" type="submit" disabled={busy || expired}>
          {busy ? "처리 중…" : retrying ? "다시 시도" : challenge ? "인증하고 승인 신청하기" : "모의 인증 번호 받기"}
        </Button>
      )}
      {challenge && (
        <button className={secondary} type="button" disabled={busy || retrying} onClick={onEdit}>
          기관 정보 수정 · 번호 다시 받기
        </button>
      )}
    </form>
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
